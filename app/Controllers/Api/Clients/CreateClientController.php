<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\DataObjectResponse;
use Wappointment\Http\Requests\ClientCreateRequestData;
use Wappointment\UseCases\Clients\CreateClientUseCase;

class CreateClientController
{
    public function __construct(
        private CreateClientUseCase $useCase
    ) {}

    public function __invoke(ClientCreateRequestData $requestData): DataObjectResponse
    {
        return $this->useCase->execute($requestData);
    }
}