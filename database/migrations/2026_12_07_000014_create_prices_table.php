<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'prices');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            name varchar(255) NOT NULL,
            type tinyint unsigned NOT NULL DEFAULT '0',
            reference_id int unsigned NOT NULL,
            staff_id int unsigned DEFAULT NULL,
            price mediumint unsigned DEFAULT NULL,
            parent int unsigned DEFAULT NULL,
            deleted_at timestamp NULL DEFAULT NULL,
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_prices.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'prices'));
    }
};
