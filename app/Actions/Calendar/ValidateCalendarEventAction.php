<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Http\Requests\CreateCalendarEventRequestData;

class ValidateCalendarEventAction
{
    public function handle(CreateCalendarEventRequestData $request): string
    {
        if (!in_array($request->kind, ['appointment', 'availability', 'busy'], true)) {
            throw new \InvalidArgumentException('Select an appointment, availability, or busy time.');
        }
        return $request->kind;
    }
}
