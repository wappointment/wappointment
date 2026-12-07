<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Http\Requests\GetCalendarEventsRequestData;
use Wappointment\Repositories\SetupRepository;

class ValidateCalendarRangeAction
{
    public function __construct(private SetupRepository $setupRepository) {}

    public function handle(GetCalendarEventsRequestData $request): array
    {
        $setup = $this->setupRepository->load();
        if ((int) ($setup['step'] ?? 0) < 4) {
            throw new \RuntimeException('Complete the initial setup before opening the calendar.');
        }

        $timezoneName = $setup['availability']['timezone'] ?? wp_timezone_string();
        try {
            $timezone = new \DateTimeZone($timezoneName);
            $start = (new \DateTimeImmutable($request->start))->setTimezone($timezone);
            $end = (new \DateTimeImmutable($request->end))->setTimezone($timezone);
        } catch (\Exception) {
            throw new \InvalidArgumentException('A valid calendar date range is required.');
        }
        if ($start >= $end) {
            throw new \InvalidArgumentException('The calendar date range is invalid.');
        }

        return [$timezone, $start, $end];
    }
}
