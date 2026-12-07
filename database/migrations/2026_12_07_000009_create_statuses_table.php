<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'statuses');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            type tinyint unsigned NOT NULL DEFAULT '0',
            start_at datetime NOT NULL,
            end_at datetime NOT NULL,
            recur tinyint unsigned NOT NULL DEFAULT '0',
            muted tinyint unsigned NOT NULL DEFAULT '0',
            source varchar(32) DEFAULT NULL,
            eventkey varchar(32) DEFAULT NULL,
            options text,
            staff_id int unsigned DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY unique_source_eventkey (source, eventkey),
            UNIQUE KEY unique_staff_id_type_start_end_source_eventkey (staff_id, type, start_at, end_at, source, eventkey)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_statuses.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'statuses'));
    }
};
