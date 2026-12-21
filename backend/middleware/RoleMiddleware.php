<?php
/*
 * RoleMiddleware – authorization: "is this user allowed to do this?"
 *
 * Runs after AuthMiddleware (which has already stored the user) and checks the role:
 *     new RoleMiddleware(['admin'])   only admins may continue, everyone else gets 403
 *
 * 401 vs 403:
 *   401 Unauthorized = we don't know who you are (not logged in / bad token)
 *   403 Forbidden    = we know who you are, but your role may not do this
 */

class RoleMiddleware
{
    /** @param string[] $allowedRoles e.g. ['admin'] */
    public function __construct(private array $allowedRoles)
    {
    }

    public function before(array $params): void
    {
        $user = Flight::get('user');
        if ($user === null) {
            throw new UnauthorizedException('Please log in to continue.');
        }
        if (!in_array($user['role'], $this->allowedRoles, true)) {
            throw new ForbiddenException('Only an administrator can do this.');
        }
    }
}
