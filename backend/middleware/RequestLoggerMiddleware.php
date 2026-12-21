<?php
/*
 * RequestLoggerMiddleware – writes every request to backend/logs/info.log:
 *
 *   [2026-12-13 14:05:12] INFO GET /houses 200 user=guest role=guest 12ms
 *   [2026-12-13 14:05:20] INFO PATCH /inquiries/3 200 user=1 role=admin 35ms
 *
 * It listens to two FlightPHP events instead of being added to every route,
 * so it also logs requests that end in an error or "endpoint not found":
 *   flight.request.received  -> remember the start time
 *   flight.response.sent     -> write the log line with the final status code
 *
 * Registered once in index.php: RequestLoggerMiddleware::register();
 */

class RequestLoggerMiddleware
{
    private static float $startedAt = 0.0;

    public static function register(): void
    {
        Flight::onEvent('flight.request.received', function () {
            self::$startedAt = microtime(true);
        });
        Flight::onEvent('flight.response.sent', [self::class, 'log']);
    }

    /** Called by FlightPHP after the response has been sent. */
    public static function log(): void
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? '';
        if ($method === 'OPTIONS') {
            return; // CORS pre-flight checks of the browser, not real requests
        }

        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        $status = Flight::response()->status();
        $user = Flight::get('user');
        $ms = (int) round((microtime(true) - self::$startedAt) * 1000);

        Logger::info(sprintf(
            '%s %s %d user=%s role=%s %dms',
            $method,
            $path,
            $status,
            $user['id'] ?? 'guest',
            $user['role'] ?? 'guest',
            $ms
        ));
    }
}
