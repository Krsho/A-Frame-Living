<?php
/*
 * CorsMiddleware – lets our frontend call the API from the browser.
 *
 * The frontend (e.g. http://localhost:8000) and the API (http://localhost:8080) are
 * different "origins". For safety, a browser only lets a page read an answer from
 * another origin if that answer contains the header
 *     Access-Control-Allow-Origin: http://localhost:8000
 * Before requests with a JSON body or an Authorization header, the browser first asks
 * with an OPTIONS request ("pre-flight") whether the real request is allowed.
 *
 * Allowed origins are in config.php under cors.allowed_origins.
 * Registered once in index.php: CorsMiddleware::register();
 */

class CorsMiddleware
{
    public static function register(): void
    {
        Flight::onEvent('flight.request.received', [self::class, 'handle']);
    }

    public static function handle(): void
    {
        self::addHeaders();

        // Answer a pre-flight OPTIONS request at once with "204 No Content" (the headers
        // above do the work). It is not a real request, so no route needs to run.
        // (A catch-all "OPTIONS *" route would make FlightPHP answer unknown URLs with 405.)
        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            Flight::halt(204);
        }
    }

    private static function addHeaders(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (!in_array($origin, AppConfig::get('cors')['allowed_origins'], true)) {
            return; // not a browser request from an allowed site: no CORS headers
        }

        // header() (plain PHP) instead of Flight::response()->header(), so the headers
        // stay even when the error handler clears the response.
        header("Access-Control-Allow-Origin: {$origin}");
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Max-Age: 600'); // the browser may remember the answer for 10 minutes
    }
}
