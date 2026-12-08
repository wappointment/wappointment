<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Calendar;

use Wappointment\Actions\Calendar\DeleteCalendarEventAction;
use Wappointment\Http\Requests\DeleteCalendarEventRequestData;
use Wappointment\Http\Responses\DeleteCalendarEventResponse;

class DeleteCalendarEventUseCase
{
    public function __construct(private DeleteCalendarEventAction $action) {}

    public function execute(DeleteCalendarEventRequestData $request): DeleteCalendarEventResponse
    {
        $result = $this->action->handle($request->eventId);
        return new DeleteCalendarEventResponse($request->eventId, $result['kind'], $result['recurrent']);
    }
}