<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Clients;

use Wappointment\Actions\Clients\ListClientsAction;
use Wappointment\Http\Responses\PaginatedClientsResponse;
use Wappointment\Http\Requests\ListClientsRequestData;

class ListClientsUseCase
{
    public function __construct(private ListClientsAction $action) {}

    public function execute(ListClientsRequestData $requestData): PaginatedClientsResponse
    {
        $result = $this->action->handle($requestData);
        return new PaginatedClientsResponse(
            (array) $result['data'],
            (int) $result['total'],
            (int) $result['page'],
            (int) $result['per_page'],
            (int) $result['total_pages'],
        );
    }
}
