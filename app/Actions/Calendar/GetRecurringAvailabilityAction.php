<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\SetupRepository;

class GetRecurringAvailabilityAction
{
    public function __construct(private SetupRepository $setupRepository) {}

    public function handle(\DateTimeImmutable $start, \DateTimeImmutable $end, \DateTimeZone $timezone): array
    {
        $setup = $this->setupRepository->load();
        $events = [];
        $schedule = $setup['availability']['schedule'] ?? [];
        $exceptions = $setup['availability']['exceptions'] ?? [];
        $day = $start->setTime(0, 0);

        while ($day < $end) {
            $dayName = strtolower($day->format('l'));
            foreach ($schedule[$dayName] ?? [] as $index => $range) {
                $occurrenceDate = $day->format('Ymd');
                $exception = $exceptions[$occurrenceDate . '-' . $index] ?? [];
                if (!empty($exception['deleted'])) {
                    continue;
                }
                try {
                    $eventStart = new \DateTimeImmutable($day->format('Y-m-d') . ' ' . $range['start'], $timezone);
                    $eventEnd = new \DateTimeImmutable($day->format('Y-m-d') . ' ' . $range['end'], $timezone);
                } catch (\Exception) {
                    continue;
                }
                if ($eventStart >= $end || $eventEnd <= $start) {
                    continue;
                }
                $events[] = [
                    'id' => 'setup-availability-' . $day->format('Ymd') . '-' . $index,
                    'title' => 'Available',
                    'start' => $eventStart->format(DATE_ATOM),
                    'end' => $eventEnd->format(DATE_ATOM),
                    'extendedProps' => ['kind' => 'availability', 'recurrent' => true, 'canManage' => true],
                ];
            }
            $day = $day->modify('+1 day');
        }

        return $events;
    }
}
