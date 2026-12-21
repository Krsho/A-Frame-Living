<?php
/* PackageItemDao – what a package does or does not include (added in Milestone 4). */

require_once __DIR__ . '/BaseDao.php';

class PackageItemDao extends BaseDao
{
    public function __construct()
    {
        parent::__construct('package_items', ['package_id', 'item', 'is_included', 'sort_order']);
    }

    /** Items of one package in display order. */
    public function getForPackage(int $packageId): array
    {
        return $this->query(
            'SELECT * FROM package_items WHERE package_id = ? ORDER BY sort_order, id',
            [$packageId]
        );
    }

    /** All items of all packages, for the "who does what" table. */
    public function getAllOrdered(): array
    {
        return $this->query('SELECT * FROM package_items ORDER BY package_id, sort_order, id');
    }

    public function getByPackageAndItem(int $packageId, string $item): ?array
    {
        return $this->queryOne(
            'SELECT * FROM package_items WHERE package_id = ? AND item = ?',
            [$packageId, $item]
        );
    }
}
