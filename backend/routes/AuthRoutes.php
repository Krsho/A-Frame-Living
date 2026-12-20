<?php
/*
 * Authentication endpoints: /auth
 *   POST /auth/register   create a customer account and log in (returns a JWT)
 *   POST /auth/login      log in with e-mail and password (returns a JWT)
 *
 * The frontend stores the returned token and sends it with every request:
 *   Authorization: Bearer <token>
 * Logging out needs no endpoint: the frontend simply forgets the token.
 */

require_once __DIR__ . '/BaseRoutes.php';

use OpenApi\Attributes as OA;

class AuthRoutes extends BaseRoutes
{
    public static function register(): void
    {
        self::route('POST /auth/register', [self::class, 'registerUser']);
        self::route('POST /auth/login', [self::class, 'login']);
    }

    private static function service(): AuthService
    {
        return Flight::authService();
    }

    #[OA\Post(path: '/auth/register', tags: ['Authentication'], summary: 'Create a customer account; the answer already contains a token (logged in)',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/RegisterInput')),
        responses: [
            new OA\Response(response: 201, description: 'Account created and logged in', content: new OA\JsonContent(ref: '#/components/schemas/LoginResult')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function registerUser(): void
    {
        self::send(self::service()->register(self::body()), 201);
    }

    #[OA\Post(path: '/auth/login', tags: ['Authentication'], summary: 'Log in. Copy the token from the answer into "Authorize" (lock icon) to try protected endpoints.',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(required: ['email', 'password'], properties: [
            new OA\Property(property: 'email', type: 'string', format: 'email', example: 'admin@aframe-living.example'),
            new OA\Property(property: 'password', type: 'string', format: 'password', example: 'Admin123!'),
        ])),
        responses: [
            new OA\Response(response: 200, description: 'Logged in', content: new OA\JsonContent(ref: '#/components/schemas/LoginResult')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 401, description: 'Wrong e-mail or password', content: new OA\JsonContent(ref: '#/components/schemas/Error')),
        ])]
    public static function login(): void
    {
        self::send(self::service()->login(self::body()));
    }
}
