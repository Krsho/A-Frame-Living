<?php
/*
 * Prepares the files for the web host (Milestone 5).
 *
 *   php tools/build-deploy.php
 *
 * It creates the folder deploy/ (git-ignored):
 *
 *   deploy/www/            upload the CONTENTS of this folder to the web folder of the host
 *     index.html, css/, js/, views/, assets/     = frontend/
 *     api/                                        = backend/  (so the API is at https://<site>/api)
 *       config/config.php                         = your backend/config/config.production.php
 *   deploy/database.sql    import this into the (empty) database of the host with phpMyAdmin
 *
 * The first run creates backend/config/config.production.php (git-ignored) with a new
 * random JWT secret. Fill in the database settings of the host there and run it again.
 * Only the copies in deploy/ are changed; the project itself stays as it is.
 */

const PLACEHOLDER = 'FILL_IN';

$root = dirname(__DIR__);
$backend = "{$root}/backend";
$target = "{$root}/deploy";
$configFile = "{$backend}/config/config.production.php";

// ---------------------------------------------------------------------
// 1. The settings for the host
// ---------------------------------------------------------------------
if (!is_file($configFile)) {
    $secret = bin2hex(random_bytes(32));
    $placeholder = PLACEHOLDER;
    file_put_contents($configFile, <<<PHP
    <?php
    /*
     * Settings for the DEPLOYED site. Git-ignored: never commit this file.
     * tools/build-deploy.php copies it to deploy/www/api/config/config.php.
     * The host shows the four database values in its control panel.
     */

    return [
        'db' => [
            'host'     => '{$placeholder}',   // e.g. mysql-<account>.alwaysdata.net
            'port'     => 3306,
            'name'     => '{$placeholder}',   // e.g. <account>_aframe
            'user'     => '{$placeholder}',
            'password' => '{$placeholder}',
            'charset'  => 'utf8mb4',
        ],
        // Random secret made for the deployed site (not the one on your PC).
        'jwt' => [
            'secret'     => '{$secret}',
            'expires_in' => 3600,
        ],
        // The frontend and the API have the same address on the host, so no other site needs access.
        'cors' => [
            'allowed_origins' => [],
        ],
        // The external API (Nominatim) uses the default settings from AppConfig.php.
    ];

    PHP);
    exit("Created backend/config/config.production.php.\n"
        . "Fill in the four database values (now " . PLACEHOLDER . ") and run this command again.\n");
}

$config = require $configFile;
foreach (['host', 'name', 'user', 'password'] as $key) {
    if (($config['db'][$key] ?? PLACEHOLDER) === PLACEHOLDER) {
        exit("Please fill in db.{$key} in backend/config/config.production.php first.\n");
    }
}
if (!is_file("{$backend}/vendor/autoload.php")) {
    exit("The Composer packages are missing. Run \"composer install\" in backend/ first.\n");
}

// ---------------------------------------------------------------------
// 2. Copy the files
// ---------------------------------------------------------------------

/** Copies a file or a folder with everything in it. Notes (*.md) and .gitkeep files are left out. */
function copyAll(string $from, string $to): int
{
    if (is_file($from)) {
        if (basename($from) === '.gitkeep' || str_ends_with($from, '.md')) {
            return 0;
        }
        if (!is_dir(dirname($to))) {
            mkdir(dirname($to), 0755, true);
        }
        if (!copy($from, $to)) {
            exit("Could not copy {$from}\n");
        }
        return 1;
    }
    $count = 0;
    foreach (array_diff(scandir($from), ['.', '..']) as $name) {
        $count += copyAll("{$from}/{$name}", "{$to}/{$name}");
    }
    return $count;
}

/** Deletes a folder that an earlier run of this script created. */
function removeFolder(string $folder): void
{
    foreach (array_diff(scandir($folder), ['.', '..']) as $name) {
        is_dir("{$folder}/{$name}") ? removeFolder("{$folder}/{$name}") : unlink("{$folder}/{$name}");
    }
    rmdir($folder);
}

if (is_dir("{$target}/www")) {
    removeFolder("{$target}/www"); // so files deleted from the project do not stay in the copy
}

$count = copyAll("{$root}/frontend", "{$target}/www");

// Only what the API needs. Not copied: the local config.php, database/ and the local logs.
$parts = [
    'index.php', '.htaccess', 'vendor', 'dao', 'docs', 'exceptions', 'middleware', 'routes',
    'services', 'utils', 'config/AppConfig.php', 'config/Database.php',
];
foreach ($parts as $part) {
    $count += copyAll("{$backend}/{$part}", "{$target}/www/api/{$part}");
}
$count += copyAll($configFile, "{$target}/www/api/config/config.php");
mkdir("{$target}/www/api/logs", 0755, true);
// An uploaded empty folder can get lost, so the logs folder gets one small file.
file_put_contents("{$target}/www/api/logs/.htaccess", "Require all denied\n");

// ---------------------------------------------------------------------
// 3. The database file: on a host the database already exists and has its own name,
//    so the lines that create and choose "aframe_living" are removed.
// ---------------------------------------------------------------------
$sql = file_get_contents("{$backend}/database/aframe_living.sql");
$sql = preg_replace('/^(CREATE DATABASE|USE)\b.*$/mi', '', $sql);
file_put_contents("{$target}/database.sql", $sql);

echo "Ready: {$count} files in deploy/www, database in deploy/database.sql.\n";
echo "Next: see \"Deploying\" in README.md.\n";
