<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Jobs;

use Wappointment\Actions\Jobs\ListJobsAction;
use Wappointment\Http\Requests\ListJobsRequestData;

class ListJobsUseCase
{
    public function __construct(private ListJobsAction $action) {}

    public function handle(ListJobsRequestData $request): array
    {
        return $this->action->handle($request);
    }
}
