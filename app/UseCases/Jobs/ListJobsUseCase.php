<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Jobs;

use Wappointment\Actions\Jobs\ListJobsAction;
use Wappointment\Http\Responses\PaginatedJobsResponse;
use Wappointment\Http\Requests\ListJobsRequestData;

class ListJobsUseCase
{
    public function __construct(private ListJobsAction $action) {}

    public function execute(ListJobsRequestData $request): PaginatedJobsResponse
    {
        $result = $this->action->handle($request);
        return new PaginatedJobsResponse(
            (array) $result['data'],
            (int) $result['total'],
            (int) $result['page'],
            (int) $result['per_page'],
            (int) $result['total_pages'],
        );
    }
}
