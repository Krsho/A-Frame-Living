<?php
/*
 * CompanyInfoDao – the company's contact details (added in Milestone 4).
 * The table always has exactly one row, with id 1.
 */

require_once __DIR__ . '/BaseDao.php';

class CompanyInfoDao extends BaseDao
{
    public const ROW_ID = 1;

    public function __construct()
    {
        parent::__construct('company_info', [
            'name', 'email', 'phone', 'city', 'country', 'hours_weekdays', 'hours_saturday',
        ]);
    }

    /** The single row of contact details, or null if the table is empty. */
    public function get(): ?array
    {
        return $this->getById(self::ROW_ID);
    }

    /** Changes some fields of the single row and returns it. */
    public function change(array $data): ?array
    {
        return $this->update(self::ROW_ID, $data);
    }
}
