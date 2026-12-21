<?php
/*
 * Company details endpoints: /company
 * There is only one set of details, so there is no POST or DELETE.
 */

require_once __DIR__ . '/BaseRoutes.php';

use OpenApi\Attributes as OA;

class CompanyRoutes extends BaseRoutes
{
    public static function register(): void
    {
        self::route('GET /company', [self::class, 'get']);
        self::route('PUT /company', [self::class, 'replace'], self::ADMIN);
        self::route('PATCH /company', [self::class, 'patch'], self::ADMIN);
    }

    private static function service(): CompanyService
    {
        return Flight::companyService();
    }

    #[OA\Get(path: '/company', tags: ['Company'], summary: 'The company contact details (Contact page)',
        responses: [
            new OA\Response(response: 200, description: 'The details', content: new OA\JsonContent(ref: '#/components/schemas/Company')),
        ])]
    public static function get(): void
    {
        self::send(self::service()->get());
    }

    #[OA\Put(path: '/company', tags: ['Company'], summary: 'Replace the company details (all required fields)',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Company')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Company')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
        ])]
    public static function replace(): void
    {
        self::send(self::service()->update(self::body()));
    }

    #[OA\Patch(path: '/company', tags: ['Company'], summary: 'Change some company details, e.g. {"phone": "+387 33 123 456"}',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Company')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Company')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
        ])]
    public static function patch(): void
    {
        self::send(self::service()->update(self::body(), true));
    }
}
