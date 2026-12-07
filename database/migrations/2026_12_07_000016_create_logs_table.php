<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'logs');
        $clients = $this->tableName($db, 'clients');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            type tinyint unsigned NOT NULL DEFAULT '0',
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            options text,
            client_id int unsigned DEFAULT NULL,
            PRIMARY KEY (id),
            KEY wappo_logs_client_id_foreign (client_id),
            FOREIGN KEY (client_id) REFERENCES {$clients} (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_logs.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'logs'));
    }
};
