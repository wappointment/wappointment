<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\CalendarService;

class CalendarServiceRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, CalendarService $model)
    {
        parent::__construct($db, $model);
    }

    public function attach(int $calendarId, int $serviceId): void
    {
        $query = $this->db->prepare(
            "SELECT id FROM {$this->table} WHERE calendar_id = %d AND service_id = %d LIMIT 1",
            [$calendarId, $serviceId]
        );
        if ($this->db->getVar($query) !== null) {
            return;
        }
        $this->create(['calendar_id' => $calendarId, 'service_id' => $serviceId]);
    }
}
