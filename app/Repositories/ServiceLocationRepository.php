<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\ServiceLocation;

class ServiceLocationRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, ServiceLocation $model)
    {
        parent::__construct($db, $model);
    }

    public function attach(int $serviceId, int $locationId): void
    {
        $query = $this->db->prepare(
            "SELECT id FROM {$this->table} WHERE service_id = %d AND location_id = %d LIMIT 1",
            [$serviceId, $locationId]
        );
        if ($this->db->getVar($query) !== null) {
            return;
        }
        $this->create(['service_id' => $serviceId, 'location_id' => $locationId]);
    }
}
