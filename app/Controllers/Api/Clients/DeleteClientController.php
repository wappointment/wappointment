<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\DeleteClientRequestData;
use Wappointment\UseCases\Clients\DeleteClientUseCase;

class DeleteClientController
{
    public function __construct(
        private DeleteClientUseCase $useCase
    ) {}

    public function __invoke(DeleteClientRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}