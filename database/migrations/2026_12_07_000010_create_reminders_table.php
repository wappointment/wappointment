<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'reminders');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            subject varchar(255) DEFAULT NULL,
            type tinyint NOT NULL DEFAULT '1',
            event tinyint NOT NULL DEFAULT '1',
            locked tinyint NOT NULL DEFAULT '0',
            published tinyint NOT NULL DEFAULT '0',
            options mediumtext,
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            lang varchar(6) DEFAULT NULL,
            parent int unsigned DEFAULT NULL,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_reminders.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'reminders'));
    }
};
