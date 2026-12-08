<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Calendar;

use Wappointment\Actions\Calendar\RescheduleCalendarAppointmentAction;
use Wappointment\Http\Requests\RescheduleCalendarAppointmentRequestData;
use Wappointment\Http\Responses\RescheduleCalendarAppointmentResponse;

class RescheduleCalendarAppointmentUseCase
{
    public function __construct(private RescheduleCalendarAppointmentAction $action) {}

    public function execute(RescheduleCalendarAppointmentRequestData $request): RescheduleCalendarAppointmentResponse
    {
        $id = $this->action->handle($request->eventId, $request->start, $request->end);
        return new RescheduleCalendarAppointmentResponse($id);
    }
}