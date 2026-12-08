<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\CalendarStatus;

class StatusRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, CalendarStatus $model)
    {
        parent::__construct($db, $model);
    }

    public function findRange(int $calendarId, string $start, string $end): array
    {
        $query = $this->db->prepare(
            "SELECT id, type, start_at, end_at, recur, options, staff_id FROM {$this->table}
             WHERE (staff_id = %d OR staff_id IS NULL)
             AND ((recur = 0 AND start_at < %s AND end_at > %s) OR recur = 1)",
            [$calendarId, $end, $start]
        );
        return $this->db->getResults($query);
    }

    public function findForCalendar(int $id, int $calendarId): ?array
    {
        $query = $this->db->prepare(
            "SELECT id, type, start_at, end_at, recur, options, staff_id FROM {$this->table}
             WHERE id = %d AND staff_id = %d",
            [$id, $calendarId]
        );
        return $this->db->getRow($query);
    }

    public function updateForCalendar(int $id, int $calendarId, array $data): int
    {
        return $this->db->update($this->table, $data, ['id' => $id, 'staff_id' => $calendarId]);
    }

    public function deleteForCalendar(int $id, int $calendarId): int
    {
        return $this->db->delete($this->table, ['id' => $id, 'staff_id' => $calendarId]);
    }
}
