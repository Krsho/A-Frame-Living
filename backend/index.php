<?php
/*
 * index.php – the single entry point of the REST API.
 *
 * Every request goes through this file:
 *   - PHP's built-in server:  php -S localhost:8080 -t backend backend/index.php
 *   - Apache (XAMPP):         backend/.htaccess sends every request here
 *
 * It loads the classes, registers services, middleware and routes, and starts FlightPHP.
 * Request flow:
 *   HTTP request -> CORS + request log -> route middleware (login, role) -> route
 *                -> service -> DAO -> MySQL -> JSON response (-> request log)
 */

// With PHP's built-in server: "return false" means "send this file yourself". Only the Swagger
// page may be opened as a file. Every other address goes through FlightPHP, so nobody can
// download internal files such as logs/info.log or database/aframe_living.sql.
// (On Apache, backend/.htaccess does the same.)
if (PHP_SAPI === 'cli-server') {
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if (in_array($path, ['/docs', '/docs/', '/docs/index.html'], true)) {
        return false;
    }
}

// Never print PHP warnings into the answer: they would break the JSON and could show file
// paths to visitors. (Exceptions are written to logs/error.log by ErrorHandlerMiddleware.)
ini_set('display_errors', '0');

require __DIR__ . '/vendor/autoload.php';

// Local time for log entries and dates (PHP's default is UTC).
date_default_timezone_set('Europe/Sarajevo');

// ---------------------------------------------------------------------
// Load our own classes (order: config, helpers, middleware, DAOs, services, routes)
// ---------------------------------------------------------------------
require_once __DIR__ . '/config/Database.php';
require_once __DIR__ . '/exceptions/HttpExceptions.php';
foreach (['utils', 'middleware', 'dao', 'services', 'routes'] as $folder) {
    foreach (glob(__DIR__ . "/{$folder}/*.php") as $file) {
        require_once $file;
    }
}

// ---------------------------------------------------------------------
// Services: Flight::register() creates each one once, when it is first used,
// e.g. Flight::houseModelService()->getCatalogue(false)
// ---------------------------------------------------------------------
Flight::register('authService', AuthService::class);
Flight::register('houseModelService', HouseModelService::class);
Flight::register('modelImageService', ModelImageService::class);
Flight::register('packageService', PackageService::class);
Flight::register('packageItemService', PackageItemService::class);
Flight::register('featureService', FeatureService::class);
Flight::register('locationService', LocationService::class);
Flight::register('projectService', ProjectService::class);
Flight::register('inquiryService', InquiryService::class);
Flight::register('userService', UserService::class);
Flight::register('faqService', FaqService::class);
Flight::register('companyService', CompanyService::class);

// No one is logged in until AuthMiddleware has checked a token.
Flight::set('user', null);

// ---------------------------------------------------------------------
// Middleware for every request
// ---------------------------------------------------------------------
CorsMiddleware::register();           // lets the frontend (another port) call the API
RequestLoggerMiddleware::register();  // every request -> logs/info.log

// Errors: always JSON, never a stack trace (details go to logs/error.log)
Flight::map('error', [ErrorHandlerMiddleware::class, 'handle']);
Flight::map('notFound', function () {
    Flight::json(['error' => 'Endpoint not found.'], 404);
});
Flight::map('methodNotFound', function () {
    Flight::json(['error' => 'This HTTP method is not allowed for this endpoint.'], 405);
});

// ---------------------------------------------------------------------
// Routes (each class adds the login/role middleware its routes need, see BaseRoutes::route)
// ---------------------------------------------------------------------
AuthRoutes::register();
HouseModelRoutes::register();
ModelImageRoutes::register();
PackageRoutes::register();
FeatureRoutes::register();
LocationRoutes::register();
ProjectRoutes::register();
InquiryRoutes::register();
UserRoutes::register();
FaqRoutes::register();
CompanyRoutes::register();
DocsRoutes::register();

Flight::start();
