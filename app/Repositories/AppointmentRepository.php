<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\Appointment;

class AppointmentRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, Appointment $model)
    {
        parent::__construct($db, $model);
    }

    public function hasConflict(int $calendarId, string $start, string $end): bool
    {
        $query = $this->db->prepare(
            "SELECT id FROM {$this->table} WHERE staff_id = %d AND start_at < %s AND end_at > %s LIMIT 1",
            [$calendarId, $end, $start]
        );
        return $this->db->getVar($query) !== null;
    }

    public function findRange(int $calendarId, string $start, string $end): array
    {
        $query = $this->db->prepare(
            "SELECT a.id, a.start_at, a.end_at, a.status, c.name AS client_name, c.email, s.name AS service_name
             FROM {$this->table} a
             LEFT JOIN {$this->db->getPrefix()}wappo_clients c ON c.id = a.client_id
             LEFT JOIN {$this->db->getPrefix()}wappo_services s ON s.id = a.service_id
             WHERE a.staff_id = %d AND a.start_at < %s AND a.end_at > %s
             ORDER BY a.start_at ASC",
            [$calendarId, $end, $start]
        );
        return $this->db->getResults($query);
    }
}
