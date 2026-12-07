<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\CreateClientAction;
use Wappointment\Http\Responses\ClientResponse;
use Wappointment\Http\Requests\ClientCreateRequestData;

class CreateClientUseCase
{
    public function __construct(private CreateClientAction $action) {}

    public function execute(ClientCreateRequestData $requestData): ClientResponse
    {
        $client = $this->action->handle($requestData);
        return new ClientResponse(
            (int) $client['id'], (string) $client['email'], (string) $client['name'],
            $client['options'] ?? null, $client['deleted_at'] ?? null,
            $client['created_at'] ?? null, $client['updated_at'] ?? null, 201,
        );
    }
}
