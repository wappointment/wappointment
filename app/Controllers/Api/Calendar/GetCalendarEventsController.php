<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\GetCalendarEventsRequestData;
use Wappointment\UseCases\Calendar\GetCalendarEventsUseCase;

class GetCalendarEventsController
{
    public function __construct(private GetCalendarEventsUseCase $useCase) {}

    public function __invoke(GetCalendarEventsRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}