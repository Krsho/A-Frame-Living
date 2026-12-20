<?php
/* Package endpoints: /packages */

require_once __DIR__ . '/BaseRoutes.php';

use OpenApi\Attributes as OA;

class PackageRoutes extends BaseRoutes
{
    public static function register(): void
    {
        self::route('GET /packages', [self::class, 'getAll']);
        self::route('GET /packages/@id:[0-9]+', [self::class, 'getOne']);
        self::route('POST /packages', [self::class, 'create'], self::ADMIN);
        self::route('PUT /packages/@id:[0-9]+', [self::class, 'replace'], self::ADMIN);
        self::route('PATCH /packages/@id:[0-9]+', [self::class, 'patch'], self::ADMIN);
        self::route('DELETE /packages/@id:[0-9]+', [self::class, 'delete'], self::ADMIN);

        // What a package includes ("who does what" on the How to buy page)
        self::route('GET /packages/@id:[0-9]+/items', [self::class, 'getItems']);
        self::route('POST /packages/@id:[0-9]+/items', [self::class, 'createItem'], self::ADMIN);
        self::route('PUT /package-items/@id:[0-9]+', [self::class, 'replaceItem'], self::ADMIN);
        self::route('PATCH /package-items/@id:[0-9]+', [self::class, 'patchItem'], self::ADMIN);
        self::route('DELETE /package-items/@id:[0-9]+', [self::class, 'deleteItem'], self::ADMIN);
    }

    private static function service(): PackageService
    {
        return Flight::packageService();
    }

    #[OA\Get(path: '/packages', tags: ['Packages'], summary: 'List the packages, each with what it includes ("items")',
        responses: [
            new OA\Response(response: 200, description: 'The packages', content: new OA\JsonContent(type: 'array', items: new OA\Items(allOf: [
                new OA\Schema(ref: '#/components/schemas/Package'),
                new OA\Schema(properties: [new OA\Property(property: 'items', type: 'array', items: new OA\Items(ref: '#/components/schemas/PackageItem'))]),
            ]))),
        ])]
    public static function getAll(): void
    {
        self::send(self::service()->getAllWithItems());
    }

    #[OA\Get(path: '/packages/{id}', tags: ['Packages'], summary: 'Get one package',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, description: 'The package', content: new OA\JsonContent(ref: '#/components/schemas/Package')),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function getOne(string $id): void
    {
        self::send(self::service()->getById((int) $id));
    }

    #[OA\Post(path: '/packages', tags: ['Packages'], summary: 'Add a package',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Package')),
        responses: [
            new OA\Response(response: 201, description: 'Created', content: new OA\JsonContent(ref: '#/components/schemas/Package')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function create(): void
    {
        self::send(self::service()->create(self::body()), 201);
    }

    #[OA\Put(path: '/packages/{id}', tags: ['Packages'], summary: 'Replace a package (all required fields)',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Package')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Package')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function replace(string $id): void
    {
        self::send(self::service()->update((int) $id, self::body()));
    }

    #[OA\Patch(path: '/packages/{id}', tags: ['Packages'], summary: 'Change some fields of a package',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/Package')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/Package')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function patch(string $id): void
    {
        self::send(self::service()->update((int) $id, self::body(), true));
    }

    #[OA\Delete(path: '/packages/{id}', tags: ['Packages'], summary: 'Delete a package (not possible while models have a price in it)',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, ref: '#/components/responses/Deleted'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function delete(string $id): void
    {
        self::service()->delete((int) $id);
        self::message('Package deleted.');
    }

    // ---------------------------------------------------------------
    // Package items: what a package does or does not include
    // ---------------------------------------------------------------

    private static function itemService(): PackageItemService
    {
        return Flight::packageItemService();
    }

    #[OA\Get(path: '/packages/{id}/items', tags: ['Packages'], summary: 'What a package includes, in display order',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, description: 'The items', content: new OA\JsonContent(type: 'array', items: new OA\Items(ref: '#/components/schemas/PackageItem'))),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function getItems(string $id): void
    {
        self::send(self::itemService()->getForPackage((int) $id));
    }

    #[OA\Post(path: '/packages/{id}/items', tags: ['Packages'], summary: 'Add an item to a package',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
        responses: [
            new OA\Response(response: 201, description: 'Created', content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function createItem(string $id): void
    {
        self::send(self::itemService()->createForPackage((int) $id, self::body()), 201);
    }

    #[OA\Put(path: '/package-items/{id}', tags: ['Packages'], summary: 'Replace a package item (all required fields)',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function replaceItem(string $id): void
    {
        self::send(self::itemService()->update((int) $id, self::body()));
    }

    #[OA\Patch(path: '/package-items/{id}', tags: ['Packages'], summary: 'Change some fields of a package item, e.g. {"is_included": true}',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
        responses: [
            new OA\Response(response: 200, description: 'Updated', content: new OA\JsonContent(ref: '#/components/schemas/PackageItem')),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
        ])]
    public static function patchItem(string $id): void
    {
        self::send(self::itemService()->update((int) $id, self::body(), true));
    }

    #[OA\Delete(path: '/package-items/{id}', tags: ['Packages'], summary: 'Delete a package item',
        parameters: [new OA\Parameter(ref: '#/components/parameters/id')],
        responses: [
            new OA\Response(response: 200, ref: '#/components/responses/Deleted'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ])]
    public static function deleteItem(string $id): void
    {
        self::itemService()->delete((int) $id);
        self::message('Package item deleted.');
    }
}
