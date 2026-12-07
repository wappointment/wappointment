<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'appointments');
        $clients = $this->tableName($db, 'clients');
        $locations = $this->tableName($db, 'locations');
        $services = $this->tableName($db, 'services');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            start_at datetime NOT NULL,
            end_at datetime NOT NULL,
            type tinyint unsigned NOT NULL DEFAULT '0',
            status tinyint NOT NULL DEFAULT '0',
            edit_key varchar(32) DEFAULT NULL,
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            options text,
            staff_id int unsigned DEFAULT NULL,
            service_id int unsigned DEFAULT NULL,
            client_id int unsigned DEFAULT NULL,
            location_id int unsigned DEFAULT NULL,
            recurrent tinyint unsigned NOT NULL DEFAULT '0',
            parent int unsigned DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY unique_staff_id_status_start_end (staff_id, status, start_at, end_at),
            KEY wappo_appointments_client_id_foreign (client_id),
            KEY wappo_appointments_service_id_foreign (service_id),
            KEY wappo_appointments_location_id_foreign (location_id),
            FOREIGN KEY (client_id) REFERENCES {$clients} (id),
            FOREIGN KEY (location_id) REFERENCES {$locations} (id),
            FOREIGN KEY (service_id) REFERENCES {$services} (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_appointments.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'appointments'));
    }
};
