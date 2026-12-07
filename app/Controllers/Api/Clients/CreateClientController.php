<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\JsonErrorResponse;
use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\ClientCreateRequestData;
use Wappointment\UseCases\Clients\CreateClientUseCase;

class CreateClientController
{
    public function __construct(
        private CreateClientUseCase $useCase
    ) {}

    public function __invoke(ClientCreateRequestData $requestData): void
    {
        try {
            $result = $this->useCase->handle($requestData);
            JsonResponse::success($result, 201);
        } catch (\InvalidArgumentException $e) {
            JsonErrorResponse::send($e->getMessage(), 400);
        } catch (\RuntimeException $e) {
            JsonErrorResponse::send($e->getMessage(), 500);
        }
    }
}