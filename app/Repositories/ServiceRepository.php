<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\Service;

class ServiceRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, Service $model)
    {
        parent::__construct($db, $model);
    }

    public function ensure(array $service): int
    {
        $existing = $this->findByName((string) $service['name']);
        if ($existing) {
            return (int) $existing['id'];
        }

        $id = $this->create([
            'name' => $service['name'],
            'sorting' => 0,
            'options' => wp_json_encode($service),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]);
        if ($id < 1) {
            throw new \RuntimeException('Could not create the service.');
        }
        return $id;
    }

    public function findByName(string $name): ?array
    {
        $query = $this->db->prepare(
            "SELECT id, name, options FROM {$this->table} WHERE name = %s AND deleted_at IS NULL ORDER BY id ASC LIMIT 1",
            [$name]
        );
        return $this->db->getRow($query);
    }
}
