<?php
declare(strict_types=1);

namespace Wappointment\Actions\Jobs;

use Wappointment\Http\Requests\ListJobsRequestData;
use Wappointment\Repositories\JobRepository;

class ListJobsAction
{
    public function __construct(private JobRepository $repository) {}

    public function handle(ListJobsRequestData $request): array
    {
        return $this->repository->paginate($request->page, $request->perPage);
    }
}
