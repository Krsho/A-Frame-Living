<?php
/*
 * BaseRoutes – small helpers shared by all route classes.
 *
 * A route class connects URLs to service methods:
 *
 *   self::route('GET /faqs/@id:[0-9]+', [FaqRoutes::class, 'getOne']);                // everyone
 *   self::route('DELETE /faqs/@id:[0-9]+', [FaqRoutes::class, 'delete'], self::ADMIN); // admins only
 *
 * The third argument says WHO may use the route. route() then adds the right
 * middleware, which runs before the route method:
 *
 *   self::PUBLIC    everyone, no login needed                (no middleware)
 *   self::OPTIONAL  everyone; if a token is sent, it is used (AuthMiddleware, optional)
 *   self::USER      any logged-in user, else 401            (AuthMiddleware)
 *   self::ADMIN     only admins: 401 if not logged in,       (AuthMiddleware + RoleMiddleware)
 *                   403 if logged in without the admin role
 *
 * Each route method reads the request, calls ONE service method and sends JSON.
 * There is no SQL and no business logic in the routes. Errors are not handled
 * here: services and middleware throw an HttpException, and ErrorHandlerMiddleware
 * turns it into a JSON error response with the right status code.
 *
 * The #[OA\...] lines above each method are the OpenAPI (Swagger) documentation
 * of that endpoint. They are read by GET /openapi.json, not run as code.
 * DocsRoutes adds the login requirements (lock icon, 401/403) automatically
 * from the access levels registered here.
 */

abstract class BaseRoutes
{
    public const PUBLIC = 'public';
    public const OPTIONAL = 'optional';
    public const USER = 'user';
    public const ADMIN = 'admin';

    /** Every registered route and its access level, e.g. ['DELETE /faqs/@id:[0-9]+' => 'admin']. Used by DocsRoutes. */
    public static array $accessLevels = [];

    /** Registers a route with FlightPHP and adds the middleware for its access level. */
    protected static function route(string $pattern, callable|array $handler, string $access = self::PUBLIC): void
    {
        $route = Flight::route($pattern, $handler);

        match ($access) {
            self::PUBLIC   => null,
            self::OPTIONAL => $route->addMiddleware(new AuthMiddleware(required: false)),
            self::USER     => $route->addMiddleware(new AuthMiddleware()),
            self::ADMIN    => $route->addMiddleware([new AuthMiddleware(), new RoleMiddleware(['admin'])]),
        };

        self::$accessLevels[$pattern] = $access;
    }

    /** The logged-in user (set by AuthMiddleware), or null for a guest. */
    protected static function currentUser(): ?array
    {
        return Flight::get('user');
    }

    /** true if the logged-in user is an admin. */
    protected static function isAdmin(): bool
    {
        return (self::currentUser()['role'] ?? null) === 'admin';
    }

    /** Sends $data as JSON with the given HTTP status code. */
    protected static function send(mixed $data, int $status = 200): void
    {
        // JSON_UNESCAPED_UNICODE keeps "Šipovo" readable instead of "Šipovo".
        Flight::json($data, $status, true, 'utf-8', JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** Sends a short confirmation, e.g. after DELETE. */
    protected static function message(string $message, int $status = 200): void
    {
        self::send(['message' => $message], $status);
    }

    /**
     * The JSON body of the request as an array.
     * Throws a 400 error if the body is not a JSON object.
     */
    protected static function body(): array
    {
        $raw = trim(Flight::request()->getBody());
        if ($raw === '') {
            return [];
        }
        $data = json_decode($raw, true);
        if (!is_array($data) || array_is_list($data) && $data !== []) {
            throw new ValidationException(['body' => 'Must be a JSON object, e.g. {"name": "..."}.']);
        }
        return $data;
    }

    /** One value from the query string (?status=new), or null. */
    protected static function query(string $name): ?string
    {
        $value = Flight::request()->query[$name] ?? null;
        return is_string($value) ? trim($value) : null;
    }
}
