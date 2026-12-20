<?php
/*
 * Runs before backend/index.php when the tests start the backend
 * (php -d auto_prepend_file=tests/api/test-bootstrap.php ...).
 * Used by the API tests (tests/api) and the browser tests (tests/e2e).
 *
 * It changes some settings for the test server only, without touching config.php:
 *   - the database becomes aframe_living_test (the real database is never used),
 *     or the name in TEST_DB_NAME (a missing database, to test the 500 error);
 *   - Nominatim becomes the URL in TEST_NOMINATIM_URL (a fake server, or a closed port);
 *   - a fixed JWT secret for tests (TEST_JWT_EXPIRES_IN can shorten the login time);
 *   - CORS also allows the address of the browser-test web server (TEST_CORS_ORIGIN);
 *   - logs are written to TEST_LOG_DIR or tests/api/logs/ instead of backend/logs/.
 */

require_once __DIR__ . '/../../backend/config/AppConfig.php';

AppConfig::override('db', ['name' => getenv('TEST_DB_NAME') ?: 'aframe_living_test']);
AppConfig::override('nominatim', [
    'base_url' => getenv('TEST_NOMINATIM_URL') ?: 'http://127.0.0.1:9',
    'timeout'  => 2,
]);
AppConfig::override('jwt', [
    'secret'     => 'test-secret-only-for-the-automated-tests-0123456789',
    'expires_in' => (int) (getenv('TEST_JWT_EXPIRES_IN') ?: 3600),
]);
if (getenv('TEST_CORS_ORIGIN')) {
    AppConfig::override('cors', ['allowed_origins' => [getenv('TEST_CORS_ORIGIN')]]);
}
AppConfig::override('log_directory', getenv('TEST_LOG_DIR') ?: __DIR__ . '/logs');
