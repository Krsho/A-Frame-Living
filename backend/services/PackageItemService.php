<?php
/*
 * PackageItemService – what a package does or does not include, e.g. "Kitchen".
 * The "who does what" table on the How to buy page is built from these rows.
 */

require_once __DIR__ . '/BaseService.php';

class PackageItemService extends BaseService
{
    private PackageDao $packageDao;

    public function __construct()
    {
        parent::__construct(new PackageItemDao(), 'Package item');
        $this->packageDao = new PackageDao();
    }

    public function getForPackage(int $packageId): array
    {
        $this->assertPackageExists($packageId);
        return $this->dao->getForPackage($packageId);
    }

    /** Adds an item to a package. The package comes from the URL, not from the body. */
    public function createForPackage(int $packageId, array $data): array
    {
        $this->assertPackageExists($packageId);
        $clean = $this->validate($data, false, null);
        $clean['package_id'] = $packageId;
        $this->checkRules($clean, null);
        return $this->dao->add($clean);
    }

    protected function validate(array $data, bool $partial, ?int $id): array
    {
        return (new Validator($data, $partial))
            ->string('item', required: true, max: 100)
            ->boolean('is_included')
            ->integer('sort_order', min: 0, max: 1000, nullable: false)
            ->validate();
    }

    /** The same item cannot be listed twice in one package. */
    protected function checkRules(array $clean, ?int $id): void
    {
        if (!isset($clean['item'])) {
            return;
        }
        $packageId = $clean['package_id'] ?? (int) $this->getById((int) $id)['package_id'];
        $existing = $this->dao->getByPackageAndItem($packageId, $clean['item']);
        if ($existing !== null && (int) $existing['id'] !== $id) {
            throw new ConflictException('This package already lists this item.', 'item');
        }
    }

    private function assertPackageExists(int $packageId): void
    {
        if ($this->packageDao->getById($packageId) === null) {
            throw new NotFoundException('Package not found.');
        }
    }
}
