<?php
/*
 * ErrorHandlerMiddleware – turns every error into a JSON response with the right status code.
 *
 * Registered in index.php with Flight::map('error', ...). FlightPHP calls it for every
 * exception that is not caught, so routes, services and other middleware never need try/catch:
 *
 *   HttpException (thrown by services/middleware) -> its own code, e.g. 400, 401, 403, 404, 409, 503
 *   PDOException "duplicate"/"still in use"       -> 409 (a safety net; services check these first)
 *   anything else                                 -> 500 "Something went wrong on the server."
 *
 * The client never sees stack traces, SQL or file paths. Instead these are written
 * to backend/logs/error.log:
 *   - rejected requests (401 and 403),
 *   - database errors and all other unexpected errors (500).
 * Normal client mistakes (400, 404, 409) are not errors of the server and are only
 * in info.log (through the request log).
 */

class ErrorHandlerMiddleware
{
    public static function handle(Throwable $e): void
    {
        [$status, $body] = self::toResponse($e);

        // Clear anything a route may already have prepared, then send the error.
        // send() is needed here: after an exception FlightPHP does not finish the request itself.
        Flight::response()->clear();
        Flight::json($body, $status, true, 'utf-8', JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        Flight::response()->send();
    }

    /** @return array{0: int, 1: array} status code and JSON body */
    private static function toResponse(Throwable $e): array
    {
        $request = self::describeRequest();

        if ($e instanceof HttpException) {
            $status = $e->getStatusCode();
            if ($status === 401 || $status === 403) {
                Logger::error("{$request} {$status} rejected: {$e->getMessage()}");
            }

            $body = ['error' => $e->getMessage()];
            if ($e->getDetails() !== []) {
                $body['details'] = $e->getDetails();
            }
            return [$status, $body];
        }

        // MySQL error codes: 1062 duplicate value, 1451 row still used by another table,
        // 1452 a foreign key points to a row that does not exist.
        if ($e instanceof PDOException) {
            $mysqlCode = (int) ($e->errorInfo[1] ?? 0);
            $known = [
                1062 => [409, 'This value already exists.'],
                1451 => [409, 'This row is still used by other data, so it cannot be deleted.'],
                1452 => [400, 'A referenced row does not exist.'],
            ];
            if (isset($known[$mysqlCode])) {
                Logger::error("{$request} {$known[$mysqlCode][0]} " . Logger::describe($e));
                return [$known[$mysqlCode][0], ['error' => $known[$mysqlCode][1]]];
            }
        }

        Logger::error("{$request} 500 " . Logger::describe($e));
        return [500, ['error' => 'Something went wrong on the server. Please try again later.']];
    }

    /** e.g. "POST /inquiries user=2" – who made the failed request. */
    private static function describeRequest(): string
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? '';
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        $user = Flight::get('user');
        return sprintf('%s %s user=%s', $method, $path, $user['id'] ?? 'guest');
    }
}
