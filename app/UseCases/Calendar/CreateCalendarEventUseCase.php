<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Calendar;

use Wappointment\Actions\Calendar\CreateAppointmentAction;
use Wappointment\Actions\Calendar\CreateStatusAction;
use Wappointment\Actions\Calendar\EnsureClientAction;
use Wappointment\Actions\Calendar\FindAppointmentResourceAction;
use Wappointment\Actions\Calendar\FindCalendarAction;
use Wappointment\Actions\Calendar\ParseCalendarDateRangeAction;
use Wappointment\Actions\Calendar\ValidateCalendarEventAction;
use Wappointment\Actions\Calendar\ValidateCustomerAction;
use Wappointment\Actions\Installation\BootstrapCalendarResourcesAction;
use Wappointment\Http\Requests\CreateCalendarEventRequestData;
use Wappointment\Http\Responses\CalendarEventResponse;

class CreateCalendarEventUseCase
{
    public function __construct(
        private BootstrapCalendarResourcesAction $bootstrapResources,
        private ValidateCalendarEventAction $validateEvent,
        private ParseCalendarDateRangeAction $parseDateRange,
        private FindCalendarAction $findCalendar,
        private ValidateCustomerAction $validateCustomer,
        private FindAppointmentResourceAction $findAppointmentResource,
        private EnsureClientAction $ensureClient,
        private CreateAppointmentAction $createAppointment,
        private CreateStatusAction $createStatus,
    ) {}

    public function execute(CreateCalendarEventRequestData $request): CalendarEventResponse
    {
        $this->bootstrapResources->handle();
        $kind = $this->validateEvent->handle($request);
        [$start, $end, $timezone] = $this->parseDateRange->handle($request->start, $request->end);
        $calendarId = $this->findCalendar->handle();

        if ($kind === 'appointment') {
            [$name, $email] = $this->validateCustomer->handle($request->toArray());
            [$service, $location] = $this->findAppointmentResource->handle($request->locationId);
            $clientId = $this->ensureClient->handle($name, $email);
            $result = $this->createAppointment->handle(
                $calendarId,
                (int) $service['id'],
                (int) $location['id'],
                $clientId,
                $start,
                $end,
            );
            return new CalendarEventResponse((int) $result['id'], 'appointment', null, 201);
        }

        $result = $this->createStatus->handle(
            $calendarId,
            $kind,
            $request->toArray(),
            $start,
            $end,
            $timezone,
        );
        return new CalendarEventResponse(
            (int) $result['id'],
            (string) $result['kind'],
            (bool) $result['recurrent'],
            201,
        );
    }
}
