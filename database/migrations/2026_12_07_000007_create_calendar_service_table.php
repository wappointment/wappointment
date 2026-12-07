<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'calendar_service');
        $calendars = $this->tableName($db, 'calendars');
        $services = $this->tableName($db, 'services');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            service_id int unsigned NOT NULL,
            calendar_id int unsigned NOT NULL,
            PRIMARY KEY (id),
            KEY wappo_calendar_service_service_id_foreign (service_id),
            KEY wappo_calendar_service_calendar_id_foreign (calendar_id),
            FOREIGN KEY (calendar_id) REFERENCES {$calendars} (id),
            FOREIGN KEY (service_id) REFERENCES {$services} (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_calendar_service.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'calendar_service'));
    }
};
