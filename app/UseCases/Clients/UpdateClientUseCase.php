<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\UpdateClientAction;
use Wappointment\Http\Requests\UpdateClientRequestData;

class UpdateClientUseCase
{
    public function __construct(private UpdateClientAction $action) {}

    public function handle(UpdateClientRequestData $requestData): array
    {
        return $this->action->handle($requestData);
    }
}
