<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\Calendar;

class CalendarRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, Calendar $model)
    {
        parent::__construct($db, $model);
    }

    public function ensure(array $availability, int $wpUid): int
    {
        $existing = $this->findByWpUid($wpUid);
        if ($existing) {
            return (int) $existing['id'];
        }

        $schedule = [];
        foreach ($availability['schedule'] as $day => $ranges) {
            $schedule[$day] = array_map(static function (array $range): array {
                [$hours, $minutes] = array_map('intval', explode(':', $range['start']));
                $start = ($hours * 60) + $minutes;
                [$hours, $minutes] = array_map('intval', explode(':', $range['end']));
                $end = ($hours * 60) + $minutes;
                return [$start, $end];
            }, $ranges);
        }

        $id = $this->create([
            'name' => $availability['name'],
            'wp_uid' => $wpUid,
            'status' => 1,
            'options' => wp_json_encode([
                'timezone' => $availability['timezone'],
                'regav' => $schedule,
                'avb' => (int) $availability['horizon'],
                'avatar' => $availability['avatar'] ?? '',
            ]),
            'availability' => wp_json_encode([]),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]);
        if ($id < 1) {
            throw new \RuntimeException('Could not create the calendar.');
        }
        return $id;
    }

    public function findByWpUid(int $wpUid): ?array
    {
        $query = $this->db->prepare(
            "SELECT * FROM {$this->table} WHERE wp_uid = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            [$wpUid]
        );
        return $this->db->getRow($query);
    }
}
