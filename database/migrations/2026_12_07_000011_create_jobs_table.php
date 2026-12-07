<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'jobs');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id bigint unsigned NOT NULL AUTO_INCREMENT,
            queue varchar(25) DEFAULT NULL,
            payload longtext NOT NULL,
            appointment_id int unsigned DEFAULT NULL,
            attempts tinyint unsigned NOT NULL DEFAULT '0',
            reserved_at int unsigned NOT NULL DEFAULT '0',
            available_at int unsigned NOT NULL DEFAULT '0',
            created_at int unsigned NOT NULL,
            PRIMARY KEY (id),
            KEY wappo_jobs_queue_reserved_at_index (queue, reserved_at)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_jobs.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'jobs'));
    }
};
