<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'orders');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            transaction_id varchar(64) DEFAULT NULL,
            status tinyint NOT NULL DEFAULT '0',
            total mediumint unsigned DEFAULT NULL,
            tax_percent mediumint unsigned NOT NULL DEFAULT '0',
            tax_amount mediumint unsigned NOT NULL DEFAULT '0',
            currency varchar(3) DEFAULT NULL,
            refunded_at timestamp NULL DEFAULT NULL,
            paid_at timestamp NULL DEFAULT NULL,
            payment tinyint NOT NULL DEFAULT '0',
            client_id int unsigned DEFAULT NULL,
            options text,
            deleted_at timestamp NULL DEFAULT NULL,
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE KEY wappo_orders_transaction_id_unique (transaction_id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_orders.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'orders'));
    }
};
