<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\SetupRepository;

class ParseCalendarDateRangeAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private ParseCalendarDateTimeAction $parseDateTime,
    ) {}

    public function handle(string $startValue, string $endValue): array
    {
        $setup = $this->setupRepository->load();
        $timezoneName = $setup['availability']['timezone'] ?? wp_timezone_string();
        try {
            $timezone = new \DateTimeZone($timezoneName);
        } catch (\Exception) {
            throw new \RuntimeException('The configured calendar timezone is invalid.');
        }

        $start = $this->parseDateTime->handle($startValue, $timezone);
        $end = $this->parseDateTime->handle($endValue, $timezone);
        if ($start >= $end) {
            throw new \InvalidArgumentException('The event end must be after its start.');
        }
        if (($end->getTimestamp() - $start->getTimestamp()) > 86400) {
            throw new \InvalidArgumentException('Calendar events cannot be longer than 24 hours.');
        }

        return [$start, $end, $timezoneName];
    }

}
