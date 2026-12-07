<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\JsonErrorResponse;
use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\DeleteClientRequestData;
use Wappointment\UseCases\Clients\DeleteClientUseCase;

class DeleteClientController
{
    public function __construct(
        private DeleteClientUseCase $useCase
    ) {}

    public function __invoke(DeleteClientRequestData $request): void
    {
        try {
            JsonResponse::send(
                $this->useCase->handle($request)
            );
        } catch (\RuntimeException $e) {
            $status = $e->getCode() === 404 ? 404 : 500;
            JsonErrorResponse::send($e->getMessage(), $status);
        }
    }
}