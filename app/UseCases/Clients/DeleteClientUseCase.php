<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\DeleteClientAction;
use Wappointment\Http\Responses\SuccessResponse;
use Wappointment\Http\Requests\DeleteClientRequestData;

class DeleteClientUseCase
{
    public function __construct(private DeleteClientAction $action) {}

    public function execute(DeleteClientRequestData $requestData): SuccessResponse
    {
        $result = $this->action->handle($requestData->id);
        return new SuccessResponse((bool) $result['success'], (string) $result['message']);
    }
}
