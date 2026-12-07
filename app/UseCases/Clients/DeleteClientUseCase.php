<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\DeleteClientAction;
use Wappointment\Http\Requests\DeleteClientRequestData;

class DeleteClientUseCase
{
    public function __construct(private DeleteClientAction $action) {}

    public function handle(DeleteClientRequestData $requestData): array
    {
        return $this->action->handle($requestData->id);
    }
}
