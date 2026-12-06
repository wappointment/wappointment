<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\SetupRepository;

class GetCalendarDataAction
{
    public function __construct(private SetupRepository $setupRepository) {}

    public function handle(string $rangeStart, string $rangeEnd): array
    {
        $setup = $this->setupRepository->load();
        if ((int) ($setup['step'] ?? 0) < 4) {
            throw new \RuntimeException('Complete the initial setup before opening the calendar.');
        }

        $timezoneName = $setup['availability']['timezone'] ?? wp_timezone_string();
        try {
            $timezone = new \DateTimeZone($timezoneName);
            $start = (new \DateTimeImmutable($rangeStart))->setTimezone($timezone);
            $end = (new \DateTimeImmutable($rangeEnd))->setTimezone($timezone);
        } catch (\Exception $exception) {
            throw new \InvalidArgumentException('A valid calendar date range is required.');
        }
        if ($start >= $end) {
            throw new \InvalidArgumentException('The calendar date range is invalid.');
        }

        global $wpdb;
        $calendarId = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$wpdb->prefix}wappo_calendars WHERE wp_uid = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            (int) ($setup['availability']['user_id'] ?? 0)
        ));
        $configuration = $this->getConfiguration($wpdb, $setup);
        $events = $this->getRecurringAvailability($setup, $start, $end, $timezone);

        if ($calendarId > 0) {
            $events = array_merge(
                $events,
                $this->getAppointments($wpdb, $calendarId, $start, $end),
                $this->getStatusEvents($wpdb, $calendarId, $start, $end, $timezone)
            );
        }

        return ['events' => $events, 'configuration' => $configuration];
    }

    private function getConfiguration(\wpdb $wpdb, array $setup): array
    {
        $serviceTable = $wpdb->prefix . 'wappo_services';
        $service = $wpdb->get_row($wpdb->prepare(
            "SELECT id, name, options FROM {$serviceTable} WHERE name = %s AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            (string) ($setup['service']['name'] ?? '')
        ), ARRAY_A);
        $locations = [];

        if ($service) {
            $locations = $wpdb->get_results($wpdb->prepare(
                "SELECT l.id, l.name, l.type FROM {$wpdb->prefix}wappo_locations l
                INNER JOIN {$wpdb->prefix}wappo_service_location sl ON sl.location_id = l.id
                WHERE sl.service_id = %d AND l.deleted_at IS NULL ORDER BY l.id ASC",
                (int) $service['id']
            ), ARRAY_A) ?? [];
        }

        $serviceOptions = $service ? json_decode((string) $service['options'], true) : [];
        return [
            'timezone' => $setup['availability']['timezone'] ?? wp_timezone_string(),
            'service' => $service ? [
                'id' => (int) $service['id'],
                'name' => $service['name'],
                'duration' => (int) ($serviceOptions['duration'] ?? $setup['service']['duration'] ?? 60),
            ] : null,
            'locations' => array_map(static fn(array $location): array => [
                'id' => (int) $location['id'],
                'name' => $location['name'],
                'type' => (int) $location['type'],
            ], $locations),
        ];
    }

    private function getRecurringAvailability(array $setup, \DateTimeImmutable $start, \DateTimeImmutable $end, \DateTimeZone $timezone): array
    {
        $events = [];
        $schedule = $setup['availability']['schedule'] ?? [];
        $day = $start->setTime(0, 0);

        while ($day < $end) {
            $dayName = strtolower($day->format('l'));
            foreach ($schedule[$dayName] ?? [] as $index => $range) {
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
                    'extendedProps' => ['kind' => 'availability', 'recurrent' => true],
                ];
            }
            $day = $day->modify('+1 day');
        }

        return $events;
    }

    private function getAppointments(\wpdb $wpdb, int $calendarId, \DateTimeImmutable $start, \DateTimeImmutable $end): array
    {
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT a.id, a.start_at, a.end_at, a.status, c.name AS client_name, c.email, s.name AS service_name
            FROM {$wpdb->prefix}wappo_appointments a
            LEFT JOIN {$wpdb->prefix}wappo_clients c ON c.id = a.client_id
            LEFT JOIN {$wpdb->prefix}wappo_services s ON s.id = a.service_id
            WHERE a.staff_id = %d AND a.start_at < %s AND a.end_at > %s
            ORDER BY a.start_at ASC",
            $calendarId,
            $end->format('Y-m-d H:i:s'),
            $start->format('Y-m-d H:i:s')
        ), ARRAY_A);
        $this->assertQuerySucceeded($wpdb);

        return array_map(static function (array $row): array {
            $clientName = trim((string) $row['client_name']);
            return [
                'id' => 'appointment-' . $row['id'],
                'title' => $clientName !== '' ? $clientName : (string) $row['email'],
                'start' => str_replace(' ', 'T', $row['start_at']),
                'end' => str_replace(' ', 'T', $row['end_at']),
                'extendedProps' => [
                    'kind' => 'appointment',
                    'email' => $row['email'],
                    'service' => $row['service_name'],
                    'status' => (int) $row['status'],
                ],
            ];
        }, $rows ?? []);
    }

    private function getStatusEvents(\wpdb $wpdb, int $calendarId, \DateTimeImmutable $start, \DateTimeImmutable $end, \DateTimeZone $timezone): array
    {
        $rows = $wpdb->get_results($wpdb->prepare(
            "SELECT id, type, start_at, end_at, recur, options FROM {$wpdb->prefix}wappo_statuses
            WHERE (staff_id = %d OR staff_id IS NULL)
            AND ((recur = 0 AND start_at < %s AND end_at > %s) OR recur = 1)",
            $calendarId,
            $end->format('Y-m-d H:i:s'),
            $start->format('Y-m-d H:i:s')
        ), ARRAY_A);
        $this->assertQuerySucceeded($wpdb);
        $events = [];

        foreach ($rows ?? [] as $row) {
            $options = json_decode((string) $row['options'], true);
            $options = is_array($options) ? $options : [];
            $kind = $options['kind'] ?? ((int) $row['type'] === 0 ? 'availability' : 'busy');
            $title = $options['title'] ?? ($kind === 'availability' ? 'Available' : 'Busy');
            $originalStart = new \DateTimeImmutable($row['start_at'], $timezone);
            $originalEnd = new \DateTimeImmutable($row['end_at'], $timezone);

            if ((int) $row['recur'] === 1) {
                $events = array_merge($events, $this->expandWeeklyEvent($row, $options, $kind, $title, $originalStart, $originalEnd, $start, $end, $timezone));
                continue;
            }

            $events[] = [
                'id' => 'status-' . $row['id'],
                'title' => $title,
                'start' => $originalStart->format(DATE_ATOM),
                'end' => $originalEnd->format(DATE_ATOM),
                'extendedProps' => ['kind' => $kind, 'recurrent' => false],
            ];
        }

        return $events;
    }

    private function expandWeeklyEvent(array $row, array $options, string $kind, string $title, \DateTimeImmutable $originalStart, \DateTimeImmutable $originalEnd, \DateTimeImmutable $rangeStart, \DateTimeImmutable $rangeEnd, \DateTimeZone $timezone): array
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
                    'extendedProps' => ['kind' => $kind, 'recurrent' => true],
                ];
            }
            $day = $day->modify('+1 day');
        }

        return $events;
    }

    private function assertQuerySucceeded(\wpdb $wpdb): void
    {
        if ($wpdb->last_error !== '') {
            throw new \RuntimeException('Could not query calendar data: ' . $wpdb->last_error);
        }
    }
}