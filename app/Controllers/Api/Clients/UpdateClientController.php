<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Clients;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\UpdateClientRequestData;
use Wappointment\UseCases\Clients\UpdateClientUseCase;

class UpdateClientController
{
    public function __construct(
        private UpdateClientUseCase $useCase
    ) {}

    public function __invoke(UpdateClientRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}
