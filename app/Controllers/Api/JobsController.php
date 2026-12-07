<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\ListJobsRequestData;
use Wappointment\UseCases\Jobs\ListJobsUseCase;

class JobsController
{
    public function __construct(
        private ListJobsUseCase $useCase
    ) {}

    public function __invoke(ListJobsRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}
