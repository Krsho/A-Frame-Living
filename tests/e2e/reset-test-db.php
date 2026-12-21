<?php
/*
 * Prepares the database for the browser tests (called by run-all.mjs):
 *   1. rebuilds aframe_living_test from backend/database/aframe_living.sql;
 *   2. gives the sample locations map coordinates, so the Locations page can draw its map.
 *
 * The coordinates are approximate positions written for the tests only (the real ones
 * are looked up with OpenStreetMap Nominatim in the admin dashboard). The real database
 * `aframe_living` is never touched.
 */

require_once __DIR__ . '/../../backend/config/Database.php';

// TEST_DB_NAME lets two test programs run at the same time, each with its own database.
define('TEST_DB', getenv('TEST_DB_NAME') ?: 'aframe_living_test');
if (!str_starts_with(TEST_DB, 'aframe_living_test')) {
    exit("TEST_DB_NAME must start with aframe_living_test (the tests delete and rebuild this database).\n");
}

$settings = Database::settings();
if ($settings['name'] === TEST_DB) {
    exit("config.php must point to the real database, not the test database.\n");
}

$pdo = new PDO(
    sprintf('mysql:host=%s;port=%d;charset=%s', $settings['host'], $settings['port'], $settings['charset']),
    $settings['user'],
    $settings['password'],
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);
$pdo->exec('DROP DATABASE IF EXISTS `' . TEST_DB . '`');
$pdo->exec('CREATE DATABASE `' . TEST_DB . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
$pdo->exec('USE `' . TEST_DB . '`');
$sql = file_get_contents(__DIR__ . '/../../backend/database/aframe_living.sql');
$pdo->exec(preg_replace('/^(CREATE DATABASE|USE)\b.*$/mi', '', $sql));

// Approximate test coordinates for every location except the last one, so the tests
// can also check the note "1 location without coordinates yet".
$pdo->exec('UPDATE locations SET latitude = 43.2 + id * 0.1, longitude = 16.5 + id * 0.2, geocoded_at = NOW() WHERE id < 14');

echo "Test database " . TEST_DB . " ready.\n";
