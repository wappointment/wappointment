<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\StatusRepository;

class GetCalendarStatusEventsAction
{
    public function __construct(
        private StatusRepository $statusRepository,
        private ExpandWeeklyStatusEventsAction $expandWeeklyEvents,
    ) {}

    public function handle(int $calendarId, \DateTimeImmutable $start, \DateTimeImmutable $end, \DateTimeZone $timezone): array
    {
        $rows = $this->statusRepository->findRange(
            $calendarId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s')
        );
        $events = [];

        foreach ($rows as $row) {
            $options = json_decode((string) $row['options'], true);
            $options = is_array($options) ? $options : [];
            $kind = $options['kind'] ?? ((int) $row['type'] === 0 ? 'availability' : 'busy');
            $title = $options['title'] ?? ($kind === 'availability' ? 'Available' : 'Busy');
            $originalStart = new \DateTimeImmutable($row['start_at'], $timezone);
            $originalEnd = new \DateTimeImmutable($row['end_at'], $timezone);

            if ((int) $row['recur'] === 1) {
                $events = array_merge($events, $this->expandWeeklyEvents->handle(
                    $row,
                    $options,
                    $kind,
                    $title,
                    $originalStart,
                    $originalEnd,
                    $start,
                    $end,
                    $timezone,
                    (int) ($row['staff_id'] ?? 0) === $calendarId,
                ));
                continue;
            }

            $events[] = [
                'id' => 'status-' . $row['id'],
                'title' => $title,
                'start' => $originalStart->format(DATE_ATOM),
                'end' => $originalEnd->format(DATE_ATOM),
                'extendedProps' => [
                    'kind' => $kind,
                    'recurrent' => false,
                    'canManage' => (int) ($row['staff_id'] ?? 0) === $calendarId,
                ],
            ];
        }

        return $events;
    }
}
