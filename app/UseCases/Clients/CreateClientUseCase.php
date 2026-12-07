<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\CreateClientAction;
use Wappointment\Http\Requests\ClientCreateRequestData;

class CreateClientUseCase
{
    public function __construct(private CreateClientAction $action) {}

    public function handle(ClientCreateRequestData $requestData): array
    {
        return $this->action->handle($requestData);
    }
}
