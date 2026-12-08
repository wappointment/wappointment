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
            "SELECT options FROM {$this->table} WHERE staff_id = %d AND start_at < %s AND end_at > %s",
            [$calendarId, $end, $start]
        );
        return $this->hasActiveAppointment($this->db->getResults($query));
    }

    public function hasConflictExcept(int $calendarId, string $start, string $end, int $appointmentId): bool
    {
        $query = $this->db->prepare(
            "SELECT options FROM {$this->table} WHERE staff_id = %d AND id <> %d AND start_at < %s AND end_at > %s",
            [$calendarId, $appointmentId, $end, $start]
        );
        return $this->hasActiveAppointment($this->db->getResults($query));
    }

    public function findRange(int $calendarId, string $start, string $end): array
    {
        $query = $this->db->prepare(
            "SELECT a.id, a.start_at, a.end_at, a.status, a.options, c.name AS client_name, c.email, s.name AS service_name
             FROM {$this->table} a
             LEFT JOIN {$this->db->getPrefix()}wappo_clients c ON c.id = a.client_id
             LEFT JOIN {$this->db->getPrefix()}wappo_services s ON s.id = a.service_id
             WHERE a.staff_id = %d AND a.start_at < %s AND a.end_at > %s
             ORDER BY a.start_at ASC",
            [$calendarId, $end, $start]
        );
        return array_values(array_filter(
            $this->db->getResults($query),
            fn(array $row): bool => !$this->isCalendarDeleted($row['options'] ?? null),
        ));
    }

    public function findForCalendar(int $id, int $calendarId): ?array
    {
        $query = $this->db->prepare(
            "SELECT id, start_at, end_at, options FROM {$this->table} WHERE id = %d AND staff_id = %d",
            [$id, $calendarId]
        );
        return $this->db->getRow($query);
    }

    public function updateForCalendar(int $id, int $calendarId, array $data): int
    {
        return $this->db->update($this->table, $data, ['id' => $id, 'staff_id' => $calendarId]);
    }

    private function hasActiveAppointment(array $rows): bool
    {
        foreach ($rows as $row) {
            if (!$this->isCalendarDeleted($row['options'] ?? null)) {
                return true;
            }
        }
        return false;
    }

    private function isCalendarDeleted(mixed $options): bool
    {
        $decoded = json_decode((string) $options, true);
        return is_array($decoded) && ($decoded['calendar_deleted'] ?? false) === true;
    }
}
