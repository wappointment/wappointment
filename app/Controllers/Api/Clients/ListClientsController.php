<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\ListClientsRequestData;
use Wappointment\UseCases\Clients\ListClientsUseCase;

class ListClientsController
{
    public function __construct(
        private ListClientsUseCase $useCase
    ) {}

    public function __invoke(ListClientsRequestData $requestData): DataObjectResponse
    {
        return $this->useCase->execute($requestData);
    }
}
