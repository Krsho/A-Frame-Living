<?php
/*
 * AuthMiddleware – authentication: "who is making this request?"
 *
 * Runs before a protected route. It reads the header
 *     Authorization: Bearer <token>
 * checks the JWT (AuthService::userFromToken) and stores the logged-in user with
 *     Flight::set('user', ['id' => 2, 'role' => 'customer', ...])
 * so the route and RoleMiddleware can use it via Flight::get('user').
 *
 * Two modes:
 *   new AuthMiddleware()                  login required: no or bad token -> 401
 *   new AuthMiddleware(required: false)   login optional: guests are allowed, but a token
 *                                         that is sent must be valid (e.g. POST /inquiries,
 *                                         where a logged-in customer's inquiry is linked to them)
 *
 * Routes get it through BaseRoutes::route(..., self::USER / self::ADMIN / self::OPTIONAL).
 */

class AuthMiddleware
{
    public function __construct(private bool $required = true)
    {
    }

    /** Called by FlightPHP before the route; throws UnauthorizedException (401) when the login is missing or invalid. */
    public function before(array $params): void
    {
        $header = Flight::request()->getHeader('Authorization');

        if ($header === '') {
            if ($this->required) {
                throw new UnauthorizedException('Please log in to continue.');
            }
            return; // a guest on an optional route
        }

        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $match)) {
            throw new UnauthorizedException('The Authorization header must look like: Bearer <token>.');
        }

        $user = Flight::authService()->userFromToken($match[1]);
        Flight::set('user', $user);
    }
}
