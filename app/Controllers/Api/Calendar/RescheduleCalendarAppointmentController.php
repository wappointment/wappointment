<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\DataObjectResponse;
use Wappointment\Http\Requests\RescheduleCalendarAppointmentRequestData;
use Wappointment\UseCases\Calendar\RescheduleCalendarAppointmentUseCase;

class RescheduleCalendarAppointmentController
{
    public function __construct(private RescheduleCalendarAppointmentUseCase $useCase) {}

    public function __invoke(RescheduleCalendarAppointmentRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}