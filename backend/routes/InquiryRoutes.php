<?php
/*
 * Inquiry endpoints: /inquiries
 *   POST /inquiries          everyone (a logged-in customer's inquiry is linked to their account)
 *   GET  /inquiries/mine     the logged-in user's own inquiries (Profile page)
 *   everything else          admins only (the dashboard)
 */

require_once __DIR__ . '/BaseRoutes.php';

use OpenApi\Attributes as OA;

class InquiryRoutes extends BaseRoutes
{
    public static function register(): void
    {
        self::route('POST /inquiries', [self::class, 'create'], self::OPTIONAL);
        self::route('GET /inquiries/mine', [self::class, 'getMine'], self::USER);
        self::route('GET /inquiries', [self::class, 'getAll'], self::ADMIN);
        self::route('GET /inquiries/@id:[0-9]+', [self::class, 'getOne'], self::ADMIN);
        self::route('PUT /inquiries/@id:[0-9]+', [self::class, 'replace'], self::ADMIN);
        self::route('PATCH /inquiries/@id:[0-9]+', [self::class, 'patch'], self::ADMIN);
        self::route('DELETE /inquiries/@id:[0-9]+', [self::class, 'delete'], self::ADMIN);
    }

    private static function service(): InquiryService
    {
        return Flight::inquiryService();
    }

    #[OA\Post(path: '/inquiries', tags: ['Inquiries'], summary: 'Send an inquiry (contact form). The status is always "new".',
        description: 'Guests can send without a token. With a token, the inquiry is linked to the logged-in user (user_id comes from the token, not from the body).',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
        responses: [
            new OA\Response(response: 201, description: 'Created', content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
        ])]
    public static function create(): void
    {
        $user = self::currentUser();
        self::send(self::service()->send(self::body(), $user ? (int) $user['id'] : null), 201);
    }

    #[OA\Get(path: '/inquiries/mine', tags: ['Inquiries'], summary: 'The inquiries the logged-in user has sent, newest first',
        responses: [
            new OA\Response(response: 200, description: 'The inquiries', content: new OA\JsonContent(type: 'array', items: new OA\Items(ref: '#/components/schemas/Inquiry'))),
        ])]
    public static function getMine(): void
    {
        self::send(self::service()->getMine((int) self::currentUser()['id']));
    }

    #[OA\Get(path: '/inquiries', tags: ['Inquiries'], summary: 'List all inquiries, newest first',
        parameters: [new OA\Parameter(name: 'status', in: 'query', required: false, description: 'Only this status', schema: new OA\Schema(type: 'string', enum: ['new', 'in_progress', 'answered', 'closed']))],
        responses: [
            new OA\Response(response: 200, description: 'The inquiries', content: new OA\JsonContent(type: 'array', items: new OA\Items(ref: '#/components/schemas/Inquiry'))),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
        ])]
    public static function getAll(): void
    {
        self::send(self::service()->getAllFiltered(self::query('status')));
    }

    #[OA\Get(path: '/inquiries/{id}', tags: ['Inquiries'], summary: 'Get one inquiry',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, description: 'The inquiry', content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function getOne(string $id): void
    {
        self::send(self::service()->getById((int) $id));
    }

    #[OA\Put(path: '/inquiries/{id}', tags: ['Inquiries'], summary: 'Replace an inquiry (all required fields)',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function replace(string $id): void
    {
        self::send(self::service()->update((int) $id, self::body()));
    }

    #[OA\Patch(path: '/inquiries/{id}', tags: ['Inquiries'], summary: 'Change some fields, e.g. the status: {"status": "answered"}',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Inquiry')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function patch(string $id): void
    {
        self::send(self::service()->update((int) $id, self::body(), true));
    }

    #[OA\Delete(path: '/inquiries/{id}', tags: ['Inquiries'], summary: 'Delete an inquiry',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, ref: '#/components/responses/Deleted'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function delete(string $id): void
    {
        self::service()->delete((int) $id);
        self::message('Inquiry deleted.');
    }
}
