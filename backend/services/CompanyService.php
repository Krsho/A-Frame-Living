<?php
/*
 * CompanyService – the company's contact details shown on the Contact page.
 *
 * There is exactly one set of details, so there is no "create" or "delete":
 * GET /company reads it and PUT/PATCH /company (admin) changes it.
 */

require_once __DIR__ . '/Validator.php';

class CompanyService
{
    private CompanyInfoDao $dao;

    public function __construct()
    {
        $this->dao = new CompanyInfoDao();
    }

    public function get(): array
    {
        $info = $this->dao->get();
        if ($info === null) {
            throw new NotFoundException('The company details have not been set up. Import the database again.');
        }
        return $info;
    }

    /** PUT ($partial = false: all required fields) or PATCH ($partial = true). */
    public function update(array $data, bool $partial = false): array
    {
        $this->get(); // 404 if the row is missing

        $clean = (new Validator($data, $partial))
            ->string('name', required: true, max: 100)
            ->email('email', required: true)
            ->string('phone', required: true, max: 30, pattern: '/^\+?[0-9 ()\/-]{6,30}$/', patternMessage: 'Must be a phone number, e.g. +387 33 000 000.')
            ->string('city', required: true, max: 100)
            ->string('country', required: true, max: 100)
            ->string('hours_weekdays', max: 60)
            ->string('hours_saturday', max: 60)
            ->validate();

        return $this->dao->change($clean);
    }
}
