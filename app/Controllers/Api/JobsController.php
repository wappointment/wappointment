<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api;

use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\ListJobsRequestData;
use Wappointment\UseCases\Jobs\ListJobsUseCase;

class JobsController
{
    public function __construct(
        private ListJobsUseCase $useCase
    ) {}

    public function __invoke(ListJobsRequestData $request): void
    {
        $result = $this->useCase->handle($request);
        
        JsonResponse::send($result);
    }
}
