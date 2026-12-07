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
            "SELECT id, type, start_at, end_at, recur, options FROM {$this->table}
             WHERE (staff_id = %d OR staff_id IS NULL)
             AND ((recur = 0 AND start_at < %s AND end_at > %s) OR recur = 1)",
            [$calendarId, $end, $start]
        );
        return $this->db->getResults($query);
    }
}
