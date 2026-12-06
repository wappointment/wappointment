<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class BootstrapCalendarResourcesAction
{
    private const COMPLETED_OPTION = 'wappointment_calendar_resources_initialized';

    public function handle(): void
    {
        if (get_option(self::COMPLETED_OPTION, false)) {
            return;
        }

        $setup = get_option('wappointment_v3_setup', []);
        if (!is_array($setup) || (int) ($setup['step'] ?? 0) < 4) {
            return;
        }

        global $wpdb;
        $availability = $setup['availability'] ?? [];
        $service = $setup['service'] ?? [];
        $userId = (int) ($availability['user_id'] ?? 0);
        if ($userId < 1 || empty($availability['schedule']) || empty($service['name'])) {
            throw new \RuntimeException('Completed setup is missing calendar or service data.');
        }

        $calendarId = $this->ensureCalendar($wpdb, $availability, $userId);
        $serviceId = $this->ensureService($wpdb, $service);
        $this->ensureCalendarService($wpdb, $calendarId, $serviceId);

        foreach ($this->locations($service) as $location) {
            $locationId = $this->ensureLocation($wpdb, $location);
            $this->ensureServiceLocation($wpdb, $serviceId, $locationId);
        }

        update_option(self::COMPLETED_OPTION, true, false);
    }

    private function ensureCalendar(\wpdb $wpdb, array $availability, int $userId): int
    {
        $table = $wpdb->prefix . 'wappo_calendars';
        $calendarId = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE wp_uid = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            $userId
        ));
        if ($calendarId > 0) {
            return $calendarId;
        }

        $schedule = [];
        foreach ($availability['schedule'] as $day => $ranges) {
            $schedule[$day] = array_map(static function (array $range): array {
                return [self::minutes($range['start']), self::minutes($range['end'])];
            }, $ranges);
        }
        $options = wp_json_encode([
            'timezone' => $availability['timezone'],
            'regav' => $schedule,
            'avb' => (int) $availability['horizon'],
            'avatar' => $availability['avatar'] ?? '',
        ]);

        if ($wpdb->insert($table, [
            'name' => $availability['name'],
            'wp_uid' => $userId,
            'status' => 1,
            'options' => $options,
            'availability' => wp_json_encode([]),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]) === false) {
            throw new \RuntimeException('Could not create the calendar: ' . $wpdb->last_error);
        }

        return (int) $wpdb->insert_id;
    }

    private function ensureService(\wpdb $wpdb, array $service): int
    {
        $table = $wpdb->prefix . 'wappo_services';
        $serviceId = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE name = %s AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            $service['name']
        ));
        if ($serviceId > 0) {
            return $serviceId;
        }

        $options = wp_json_encode($service);
        if ($wpdb->insert($table, [
            'name' => $service['name'],
            'sorting' => 0,
            'options' => $options,
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]) === false) {
            throw new \RuntimeException('Could not create the service: ' . $wpdb->last_error);
        }

        return (int) $wpdb->insert_id;
    }

    private function ensureLocation(\wpdb $wpdb, array $location): int
    {
        $table = $wpdb->prefix . 'wappo_locations';
        $locationId = (int) $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE name = %s AND type = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            $location['name'],
            $location['type']
        ));
        if ($locationId > 0) {
            return $locationId;
        }

        if ($wpdb->insert($table, [
            'name' => $location['name'],
            'type' => $location['type'],
            'status' => 0,
            'options' => wp_json_encode($location['options']),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]) === false) {
            throw new \RuntimeException('Could not create a service location: ' . $wpdb->last_error);
        }

        return (int) $wpdb->insert_id;
    }

    private function ensureCalendarService(\wpdb $wpdb, int $calendarId, int $serviceId): void
    {
        $table = $wpdb->prefix . 'wappo_calendar_service';
        $exists = $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE calendar_id = %d AND service_id = %d LIMIT 1",
            $calendarId,
            $serviceId
        ));
        if ($exists) {
            return;
        }

        if ($wpdb->insert($table, ['calendar_id' => $calendarId, 'service_id' => $serviceId]) === false) {
            throw new \RuntimeException('Could not assign the service to the calendar: ' . $wpdb->last_error);
        }
    }

    private function ensureServiceLocation(\wpdb $wpdb, int $serviceId, int $locationId): void
    {
        $table = $wpdb->prefix . 'wappo_service_location';
        $exists = $wpdb->get_var($wpdb->prepare(
            "SELECT id FROM {$table} WHERE service_id = %d AND location_id = %d LIMIT 1",
            $serviceId,
            $locationId
        ));
        if ($exists) {
            return;
        }

        if ($wpdb->insert($table, ['service_id' => $serviceId, 'location_id' => $locationId]) === false) {
            throw new \RuntimeException('Could not assign a location to the service: ' . $wpdb->last_error);
        }
    }

    private function locations(array $service): array
    {
        $locations = [];
        if (!empty($service['video'])) {
            $locations[] = [
                'name' => 'Video meeting',
                'type' => 5,
                'options' => ['type' => $service['provider']],
            ];
        }
        if (!empty($service['address_enabled'])) {
            $locations[] = [
                'name' => 'At a Location',
                'type' => 1,
                'options' => ['type' => 'physical', 'address' => $service['address']],
            ];
        }
        if (!empty($service['phone'])) {
            $locations[] = [
                'name' => 'By Phone',
                'type' => 2,
                'options' => [
                    'type' => 'phone',
                    'countries' => array_values(array_filter(array_map('trim', explode(',', $service['countries'] ?? '')))),
                ],
            ];
        }

        return $locations;
    }

    private static function minutes(string $time): int
    {
        [$hours, $minutes] = array_map('intval', explode(':', $time));
        return ($hours * 60) + $minutes;
    }
}