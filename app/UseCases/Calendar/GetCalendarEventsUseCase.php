<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Calendar;

use Wappointment\Actions\Calendar\FindCalendarForRangeAction;
use Wappointment\Actions\Calendar\GetCalendarAppointmentsAction;
use Wappointment\Actions\Calendar\GetCalendarConfigurationAction;
use Wappointment\Actions\Calendar\GetCalendarStatusEventsAction;
use Wappointment\Actions\Calendar\GetRecurringAvailabilityAction;
use Wappointment\Actions\Calendar\ValidateCalendarRangeAction;
use Wappointment\Http\Requests\GetCalendarEventsRequestData;
use Wappointment\Http\Responses\CalendarEventsResponse;

class GetCalendarEventsUseCase
{
    public function __construct(
        private ValidateCalendarRangeAction $validateRange,
        private FindCalendarForRangeAction $findCalendar,
        private GetCalendarConfigurationAction $getConfiguration,
        private GetRecurringAvailabilityAction $getRecurringAvailability,
        private GetCalendarAppointmentsAction $getAppointments,
        private GetCalendarStatusEventsAction $getStatusEvents,
    ) {}

    public function execute(GetCalendarEventsRequestData $request): CalendarEventsResponse
    {
        [$timezone, $start, $end] = $this->validateRange->handle($request);
        $calendarId = $this->findCalendar->handle();
        $configuration = $this->getConfiguration->handle();
        $events = $this->getRecurringAvailability->handle($start, $end, $timezone);

        if ($calendarId > 0) {
            $events = array_merge(
                $events,
                $this->getAppointments->handle($calendarId, $start, $end),
                $this->getStatusEvents->handle($calendarId, $start, $end, $timezone),
            );
        }

        return new CalendarEventsResponse($events, $configuration);
    }
}
