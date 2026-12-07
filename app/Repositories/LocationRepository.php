<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\Location;

class LocationRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, Location $model)
    {
        parent::__construct($db, $model);
    }

    public function ensure(array $location): int
    {
        $query = $this->db->prepare(
            "SELECT id FROM {$this->table} WHERE name = %s AND type = %d AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            [$location['name'], $location['type']]
        );
        $existing = $this->db->getRow($query);
        if ($existing) {
            return (int) $existing['id'];
        }

        $id = $this->create([
            'name' => $location['name'],
            'type' => $location['type'],
            'status' => 0,
            'options' => wp_json_encode($location['options']),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]);
        if ($id < 1) {
            throw new \RuntimeException('Could not create the service location.');
        }
        return $id;
    }

    public function findForService(int $serviceId): array
    {
        $query = $this->db->prepare(
            "SELECT l.id, l.name, l.type FROM {$this->table} l
             INNER JOIN {$this->db->getPrefix()}wappo_service_location sl ON sl.location_id = l.id
             WHERE sl.service_id = %d AND l.deleted_at IS NULL ORDER BY l.id ASC",
            [$serviceId]
        );
        return $this->db->getResults($query);
    }

    public function findAssigned(int $serviceId, int $locationId): ?array
    {
        $query = $this->db->prepare(
            "SELECT l.id FROM {$this->table} l
             INNER JOIN {$this->db->getPrefix()}wappo_service_location sl ON sl.location_id = l.id
             WHERE sl.service_id = %d AND l.id = %d AND l.deleted_at IS NULL LIMIT 1",
            [$serviceId, $locationId]
        );
        return $this->db->getRow($query);
    }
}
