<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

class ExpandWeeklyStatusEventsAction
{
    public function handle(array $row, array $options, string $kind, string $title, \DateTimeImmutable $originalStart, \DateTimeImmutable $originalEnd, \DateTimeImmutable $rangeStart, \DateTimeImmutable $rangeEnd, \DateTimeZone $timezone, bool $canManage): array
    {
        $duration = $originalEnd->getTimestamp() - $originalStart->getTimestamp();
        $until = isset($options['repeat_until'])
            ? new \DateTimeImmutable($options['repeat_until'] . ' 23:59:59', $timezone)
            : $rangeEnd;
        $day = $rangeStart->setTime(0, 0);
        if ($day < $originalStart->setTime(0, 0)) {
            $day = $originalStart->setTime(0, 0);
        }

        $events = [];
        while ($day < $rangeEnd && $day <= $until) {
            if ($day->format('N') === $originalStart->format('N')) {
                $occurrenceDate = $day->format('Ymd');
                $exception = $options['exceptions'][$occurrenceDate] ?? [];
                if (!empty($exception['deleted'])) {
                    $day = $day->modify('+1 day');
                    continue;
                }
                $eventStart = $day->setTime(
                    (int) $originalStart->format('H'),
                    (int) $originalStart->format('i'),
                    (int) $originalStart->format('s')
                );
                $eventEnd = $eventStart->modify('+' . $duration . ' seconds');
                $events[] = [
                    'id' => 'status-' . $row['id'] . '-' . $day->format('Ymd'),
                    'title' => $title,
                    'start' => $eventStart->format(DATE_ATOM),
                    'end' => $eventEnd->format(DATE_ATOM),
                    'extendedProps' => ['kind' => $kind, 'recurrent' => true, 'canManage' => $canManage],
                ];
            }
            $day = $day->modify('+1 day');
        }

        return $events;
    }
}
