<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\JsonErrorResponse;
use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\UpdateClientRequestData;
use Wappointment\UseCases\Clients\UpdateClientUseCase;

class UpdateClientController
{
    public function __construct(
        private UpdateClientUseCase $useCase
    ) {}

    public function __invoke(UpdateClientRequestData $request): void
    {
        try {
            $result = $this->useCase->handle($request);
            JsonResponse::success($result);
        } catch (\RuntimeException $e) {
            $status = $e->getCode() === 404 ? 404 : 500;
            JsonErrorResponse::send($e->getMessage(), $status);
        }
    }
}
