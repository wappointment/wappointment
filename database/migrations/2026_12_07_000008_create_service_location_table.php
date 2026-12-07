<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'service_location');
        $locations = $this->tableName($db, 'locations');
        $services = $this->tableName($db, 'services');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            service_id int unsigned NOT NULL,
            location_id int unsigned NOT NULL,
            PRIMARY KEY (id),
            KEY wappo_service_location_service_id_foreign (service_id),
            KEY wappo_service_location_location_id_foreign (location_id),
            FOREIGN KEY (location_id) REFERENCES {$locations} (id),
            FOREIGN KEY (service_id) REFERENCES {$services} (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_service_location.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'service_location'));
    }
};
