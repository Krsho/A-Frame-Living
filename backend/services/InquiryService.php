<?php
/*
 * InquiryService – messages sent through the contact form.
 *
 * - Anyone can send an inquiry (guests too); it always starts with the status "new".
 * - If the sender is logged in, the inquiry is linked to their account. The user id
 *   comes from the JWT (never from the request body, so nobody can send in someone
 *   else's name), and the customer sees it later on the Profile page.
 * - The admin reads all inquiries and changes the status (new -> in_progress -> answered -> closed).
 */

require_once __DIR__ . '/BaseService.php';

class InquiryService extends BaseService
{
    public const STATUSES = ['new', 'in_progress', 'answered', 'closed'];

    private HouseModelDao $modelDao;

    public function __construct()
    {
        parent::__construct(new InquiryDao(), 'Inquiry');
        $this->modelDao = new HouseModelDao();
    }

    /** All inquiries with the model name, newest first, optionally only one status. */
    public function getAllFiltered(?string $status): array
    {
        if ($status !== null && $status !== '' && !in_array($status, self::STATUSES, true)) {
            $this->fieldError('status', 'Must be one of: ' . implode(', ', self::STATUSES) . '.');
        }
        return $this->dao->getAllWithModel($status ?: null);
    }

    /** POST /inquiries – $userId is the logged-in sender, or null for a guest. */
    public function send(array $data, ?int $userId): array
    {
        $clean = $this->validate($data, false, null);
        $this->checkRules($clean, null);
        $clean['user_id'] = $userId;
        return $this->dao->add($clean);
    }

    /** GET /inquiries/mine – the logged-in customer's own inquiries, newest first. */
    public function getMine(int $userId): array
    {
        return $this->dao->getForUser($userId);
    }

    protected function validate(array $data, bool $partial, ?int $id): array
    {
        $validator = (new Validator($data, $partial))
            ->integer('model_id', min: 1)
            ->string('name', required: true, min: 2, max: 120)
            ->email('email', required: true)
            ->string('subject', required: true, min: 3, max: 150)
            ->string('message', required: true, min: 10, max: 2000);

        // The status can only be changed later (by the admin), not chosen when sending.
        if ($id !== null) {
            $validator->enum('status', self::STATUSES);
        }
        return $validator->validate();
    }

    protected function checkRules(array $clean, ?int $id): void
    {
        if (isset($clean['model_id']) && $this->modelDao->getById($clean['model_id']) === null) {
            $this->fieldError('model_id', 'This house model does not exist.');
        }
    }
}
