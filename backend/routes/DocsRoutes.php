<?php
/*
 * GET /openapi.json – the OpenAPI document of this API.
 *
 * swagger-php reads the #[OA\...] attributes in backend/routes/ and backend/docs/
 * and builds the document on every request, so the documentation always matches
 * the code. The Swagger page (backend/docs/index.html) displays it.
 *
 * Login requirements are added automatically: for every route registered with
 * self::USER or self::ADMIN (see BaseRoutes::route), the operation gets the lock
 * icon (bearer token) and the 401/403 answers. So the documented access rules
 * can never differ from the real ones.
 */

require_once __DIR__ . '/BaseRoutes.php';

use OpenApi\Attributes as OA;
use OpenApi\Generator;

class DocsRoutes extends BaseRoutes
{
    public static function register(): void
    {
        self::route('GET /openapi.json', [self::class, 'openApi']);
        // Opening the backend root in a browser leads to the Swagger page.
        self::route('GET /', [self::class, 'home']);
    }

    public static function home(): void
    {
        Flight::redirect(self::baseUrl() . '/docs/');
    }

    public static function openApi(): void
    {
        // swagger-php reads the attributes with PHP reflection, so the classes that
        // carry them must be loaded (the route classes already are, see index.php).
        require_once __DIR__ . '/../docs/OpenApiDefinitions.php';

        $openApi = (new Generator())->generate([__DIR__, __DIR__ . '/../docs']);

        // The server address is where this backend runs right now
        // (e.g. http://localhost:8080), so "Try it out" works locally and when deployed.
        $openApi->servers = [new OA\Server(url: self::baseUrl(), description: 'This backend')];

        // Decoded as objects (not arrays), so empty JSON objects {} stay {} when sent again.
        $document = json_decode($openApi->toJson());
        self::addAccessRules($document);

        self::send($document);
    }

    /**
     * Marks every protected operation in the document:
     *   USER/ADMIN    -> lock icon (security: bearerAuth) and a 401 answer
     *   ADMIN         -> also a 403 answer and "Admin only." in the description
     *   OPTIONAL      -> a note that a token may be sent
     */
    private static function addAccessRules(object $document): void
    {
        foreach (BaseRoutes::$accessLevels as $pattern => $access) {
            [$method, $path] = explode(' ', $pattern, 2);
            // Flight pattern -> OpenAPI path, e.g. "/faqs/@id:[0-9]+" -> "/faqs/{id}"
            $path = preg_replace('/@(\w+)(:[^\/]+)?/', '{$1}', $path);
            $method = strtolower($method);

            $operation = $document->paths->{$path}->{$method} ?? null;
            if ($operation === null) {
                continue; // not documented (e.g. the redirect from "/")
            }
            $description = $operation->description ?? '';

            if ($access === self::USER || $access === self::ADMIN) {
                $operation->security = [(object) ['bearerAuth' => []]];
                $operation->responses->{'401'} = (object) ['$ref' => '#/components/responses/Unauthorized'];
            }
            if ($access === self::ADMIN) {
                $operation->responses->{'403'} = (object) ['$ref' => '#/components/responses/Forbidden'];
                $operation->description = trim("**Admin only.** {$description}");
            }
            if ($access === self::OPTIONAL) {
                // An empty {} in the list means "a token is optional".
                $operation->security = [(object) ['bearerAuth' => []], (object) []];
                $operation->description = trim("Login optional: with a token the answer can depend on the user. {$description}");
            }
        }
    }

    /** e.g. "http://localhost:8080" or "https://example.com/backend" */
    private static function baseUrl(): string
    {
        $request = Flight::request();
        $base = rtrim(str_replace('\\', '/', $request->base), '/');
        return $request->scheme . '://' . $request->host . $base;
    }
}
