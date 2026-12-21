<?php
/*
 * AuthService – registration, login and the JWT.
 *
 * Login:     e-mail + password -> password_verify() against the stored hash
 *            -> a signed JWT that the frontend sends with every request.
 * Register:  creates a CUSTOMER account (nobody can make themselves admin)
 *            and logs the new user in straight away.
 * Middleware: userFromToken() checks a JWT and loads the user from the database,
 *            so a deleted user or a changed role takes effect immediately.
 *
 * Logs (requirements): successful logins and registrations -> info.log,
 *                      failed logins -> error.log.
 */

require_once __DIR__ . '/Validator.php';

class AuthService
{
    private UserDao $userDao;

    public function __construct()
    {
        $this->userDao = new UserDao();
    }

    /** POST /auth/register – returns ['token' => ..., 'user' => ...]. */
    public function register(array $data): array
    {
        // The role is always "customer". Admins are created by an admin (POST /users).
        if (array_key_exists('role', $data)) {
            throw new ValidationException(['role' => 'You cannot choose a role when registering.']);
        }

        $user = Flight::userService()->create($data); // validation, unique e-mail, password hash
        Logger::info("Registration user={$user['id']} email={$user['email']}");

        return $this->loginResult($user);
    }

    /** POST /auth/login – returns ['token' => ..., 'user' => ...] or throws 401. */
    public function login(array $data): array
    {
        $clean = (new Validator($data))
            ->email('email', required: true)
            ->string('password', required: true, max: 72)
            ->validate();

        $user = $this->userDao->getByEmailWithPassword($clean['email']);

        // The same message for "unknown e-mail" and "wrong password", so nobody can
        // find out which e-mail addresses have an account.
        if ($user === null || !password_verify($data['password'], $user['password_hash'])) {
            Logger::error("Failed login email={$clean['email']}");
            throw new UnauthorizedException('Wrong e-mail or password.');
        }

        unset($user['password_hash']); // never send the hash to the client
        Logger::info("Login user={$user['id']} role={$user['role']}");

        return $this->loginResult($user);
    }

    /**
     * Used by AuthMiddleware: checks the token and returns the user it belongs to.
     * @throws UnauthorizedException (401) for an invalid/expired token or a deleted user
     */
    public function userFromToken(string $token): array
    {
        $payload = Jwt::decode($token, $this->secret());

        $user = $this->userDao->getById((int) ($payload['sub'] ?? 0));
        if ($user === null) {
            throw new UnauthorizedException('This account no longer exists.');
        }
        return $user;
    }

    /** The answer of login and register: a new token plus the user's public data. */
    private function loginResult(array $user): array
    {
        $now = time();
        $expiresIn = (int) AppConfig::get('jwt')['expires_in'];

        $token = Jwt::encode([
            'sub'   => (int) $user['id'],  // "subject": whom the token belongs to
            'email' => $user['email'],
            'role'  => $user['role'],
            'iat'   => $now,               // "issued at"
            'exp'   => $now + $expiresIn,  // "expires": after this the token is rejected
        ], $this->secret());

        return ['token' => $token, 'expires_in' => $expiresIn, 'user' => $user];
    }

    /** The JWT secret from config.php. Refuses to work with the placeholder from the template. */
    private function secret(): string
    {
        $secret = (string) (AppConfig::get('jwt')['secret'] ?? '');
        if (strlen($secret) < 32 || str_starts_with($secret, 'replace-with')) {
            throw new RuntimeException('Set a long random jwt.secret in backend/config/config.php.');
        }
        return $secret;
    }
}
