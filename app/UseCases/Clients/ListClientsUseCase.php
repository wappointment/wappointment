<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\ListClientsAction;
use Wappointment\Http\Requests\ListClientsRequestData;

class ListClientsUseCase
{
    public function __construct(private ListClientsAction $action) {}

    public function handle(ListClientsRequestData $requestData): array
    {
        return $this->action->handle($requestData);
    }
}
