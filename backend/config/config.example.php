<?php
/*
 * Configuration TEMPLATE – this file is committed to Git.
 *
 * To run the backend:
 *   1. Copy this file to backend/config/config.php
 *   2. Fill in your own values there.
 *
 * config.php is git-ignored, so passwords and secrets never end up on GitHub.
 */

return [
    // MySQL connection (used by backend/config/Database.php)
    'db' => [
        'host'     => '127.0.0.1',
        'port'     => 3306,
        'name'     => 'aframe_living',
        'user'     => 'root',
        'password' => '',          // XAMPP's default root user has no password
        'charset'  => 'utf8mb4',
    ],

    // JSON Web Tokens (login, Milestone 4).
    // The secret signs every token: anyone who knows it can create valid tokens,
    // so use a long random value and never commit it. Create one with:
    //   php -r "echo bin2hex(random_bytes(32));"
    'jwt' => [
        'secret'     => 'replace-with-a-long-random-secret',
        'expires_in' => 3600,      // seconds a login stays valid (1 hour)
    ],

    // CORS: which websites may call this API from a browser. The frontend runs on a
    // different address (port 8000) than the API (port 8080), so it must be listed here.
    'cors' => [
        'allowed_origins' => ['http://localhost:8000', 'http://127.0.0.1:8000'],
    ],

    // External API: OpenStreetMap Nominatim (geocoding of locations, Milestone 3).
    // Nominatim needs no API key, but its usage policy asks for an app name in the
    // User-Agent and allows at most 1 request per second.
    'nominatim' => [
        'base_url'   => 'https://nominatim.openstreetmap.org',
        'user_agent' => 'AFrameLiving/1.0 (university project)',
        'email'      => '',       // optional contact e-mail sent with each request
        'timeout'    => 5,        // seconds before the request is cancelled
    ],
];
