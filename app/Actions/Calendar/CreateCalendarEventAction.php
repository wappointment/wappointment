<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Actions\Installation\BootstrapCalendarResourcesAction;
use Wappointment\Repositories\SetupRepository;

class CreateCalendarEventAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private BootstrapCalendarResourcesAction $bootstrapResources
    ) {}

    public function handle(array $input): array
    {
        $setup = $this->setupRepository->load();
        if ((int) ($setup['step'] ?? 0) < 4) {
            throw new \RuntimeException('Complete the initial setup before creating calendar events.');
        }
        $this->bootstrapResources->handle();

        $kind = $input['kind'] ?? '';
        if (!in_array($kind, ['appointment', 'availability', 'busy'], true)) {
            throw new \InvalidArgumentException('Select an appointment, availability, or busy time.');
        }
        $timezoneName = $setup['availability']['timezone'] ?? wp_timezone_string();
        try {
            $timezone = new \DateTimeZone($timezoneName);
        } catch (\Exception) {
            throw new \RuntimeException('The configured calendar timezone is invalid.');
        }

        $start = $this->parseDateTime($input['start'] ?? '', $timezone);
        $end = $this->parseDateTime($input['end'] ?? '', $timezone);
        if ($start >= $end) {
            throw new \InvalidArgumentException('The event end must be after its start.');
        }
        if (($end->getTimestamp() - $start->getTimestamp()) > 86400) {
            throw new \InvalidArgumentException('Calendar events cannot be longer than 24 hours.');
        }

        global $wpdb;
        $calendarId = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$wpdb->prefix}wappo_calendars WHERE wp_uid = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            (int) ($setup['availability']['user_id'] ?? 0)
        ));
        if ($calendarId < 1) {
            throw new \RuntimeException('The setup staff calendar has not been initialized.');
        }

        if ($kind === 'appointment') {
            return $this->createAppointment($wpdb, $setup, $calendarId, $input, $start, $end);
        }

        return $this->createStatus($wpdb, $calendarId, $kind, $input, $start, $end, $timezoneName);
    }

    private function createAppointment(\wpdb $wpdb, array $setup, int $calendarId, array $input, \DateTimeImmutable $start, \DateTimeImmutable $end): array
    {
        $name = sanitize_text_field((string) ($input['customer_name'] ?? ''));
        $email = sanitize_email((string) ($input['customer_email'] ?? ''));
        if ($name === '' || strlen($name) > 255 || !is_email($email)) {
            throw new \InvalidArgumentException('Enter the customer name and a valid email address.');
        }

        $serviceTable = $wpdb->prefix . 'wappo_services';
        $service = $wpdb->get_row($wpdb->prepare(
            "SELECT id FROM {$serviceTable} WHERE name = %s AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            (string) ($setup['service']['name'] ?? '')
        ), ARRAY_A);
        if (!$service) {
            throw new \RuntimeException('The configured service has not been initialized.');
        }

        $locationId = (int) ($input['location_id'] ?? 0);
        $locationTable = $wpdb->prefix . 'wappo_service_location';
        $location = $wpdb->get_row($wpdb->prepare(
            "SELECT l.id FROM {$wpdb->prefix}wappo_locations l
            INNER JOIN {$locationTable} sl ON sl.location_id = l.id
            WHERE sl.service_id = %d AND l.id = %d AND l.deleted_at IS NULL LIMIT 1",
            (int) $service['id'],
            $locationId
        ), ARRAY_A);
        if (!$location) {
            throw new \InvalidArgumentException('Select a delivery location configured for this service.');
        }

        $appointmentTable = $wpdb->prefix . 'wappo_appointments';
        $conflict = $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$appointmentTable} WHERE staff_id = %d AND start_at < %s AND end_at > %s LIMIT 1",
            $calendarId,
            $end->format('Y-m-d H:i:s'),
            $start->format('Y-m-d H:i:s')
        ));
        if ($conflict) {
            throw new \InvalidArgumentException('This time overlaps an existing appointment.');
        }

        $clientTable = $wpdb->prefix . 'wappo_clients';
        $client = $wpdb->get_row($wpdb->prepare(
            "SELECT id FROM {$clientTable} WHERE email = %s LIMIT 1",
            $email
        ), ARRAY_A);
        if ($client) {
            $clientId = (int) $client['id'];
            if ($wpdb->update($clientTable, ['name' => $name], ['id' => $clientId]) === false) {
                throw new \RuntimeException('Could not update the customer: ' . $wpdb->last_error);
            }
        } else {
            if ($wpdb->insert($clientTable, [
                'email' => $email,
                'name' => $name,
                'options' => wp_json_encode([]),
                'created_at' => current_time('mysql'),
                'updated_at' => current_time('mysql'),
            ]) === false) {
                throw new \RuntimeException('Could not create the customer: ' . $wpdb->last_error);
            }
            $clientId = (int) $wpdb->insert_id;
        }

        if ($wpdb->insert($appointmentTable, [
            'start_at' => $start->format('Y-m-d H:i:s'),
            'end_at' => $end->format('Y-m-d H:i:s'),
            'type' => 0,
            'status' => 1,
            'edit_key' => wp_generate_password(32, false, false),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
            'options' => wp_json_encode(['source' => 'admin_calendar']),
            'staff_id' => $calendarId,
            'service_id' => (int) $service['id'],
            'client_id' => $clientId,
            'location_id' => (int) $location['id'],
            'recurrent' => 0,
        ]) === false) {
            throw new \RuntimeException('Could not create the appointment: ' . $wpdb->last_error);
        }

        return ['id' => (int) $wpdb->insert_id, 'kind' => 'appointment'];
    }

    private function createStatus(\wpdb $wpdb, int $calendarId, string $kind, array $input, \DateTimeImmutable $start, \DateTimeImmutable $end, string $timezone): array
    {
        $repeatWeekly = $input['repeat_weekly'] ?? false;
        if (!is_bool($repeatWeekly)) {
            throw new \InvalidArgumentException('The repeat option must be true or false.');
        }
        $repeatUntil = null;
        if ($repeatWeekly && !empty($input['repeat_until'])) {
            $repeatUntil = (string) $input['repeat_until'];
            $untilDate = $this->parseDate($repeatUntil, $start->getTimezone());
            if ($untilDate < $start->setTime(0, 0)) {
                throw new \InvalidArgumentException('The repeat end date must be on or after the first occurrence.');
            }
            $repeatUntil = $untilDate->format('Y-m-d');
        }

        $table = $wpdb->prefix . 'wappo_statuses';
        $options = [
            'kind' => $kind,
            'title' => $kind === 'availability' ? 'Available' : 'Busy',
            'timezone' => $timezone,
        ];
        if ($repeatUntil !== null) {
            $options['repeat_until'] = $repeatUntil;
        }

        if ($wpdb->insert($table, [
            'type' => $kind === 'availability' ? 0 : 1,
            'start_at' => $start->format('Y-m-d H:i:s'),
            'end_at' => $end->format('Y-m-d H:i:s'),
            'recur' => $repeatWeekly ? 1 : 0,
            'muted' => 0,
            'source' => 'wappointment_admin',
            'eventkey' => bin2hex(random_bytes(16)),
            'options' => wp_json_encode($options),
            'staff_id' => $calendarId,
        ]) === false) {
            throw new \RuntimeException('Could not save the calendar time: ' . $wpdb->last_error);
        }

        return ['id' => (int) $wpdb->insert_id, 'kind' => $kind, 'recurrent' => $repeatWeekly];
    }

    private function parseDateTime(string $value, \DateTimeZone $timezone): \DateTimeImmutable
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value, $timezone);
        $errors = \DateTimeImmutable::getLastErrors();
        if (!$date || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $date->format('Y-m-d\TH:i') !== $value) {
            throw new \InvalidArgumentException('Enter a valid start and end date/time.');
        }
        return $date;
    }

    private function parseDate(string $value, \DateTimeZone $timezone): \DateTimeImmutable
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value, $timezone);
        $errors = \DateTimeImmutable::getLastErrors();
        if (!$date || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $date->format('Y-m-d') !== $value) {
            throw new \InvalidArgumentException('Enter a valid repeat end date.');
        }
        return $date;
    }
}