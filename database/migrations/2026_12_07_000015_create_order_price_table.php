<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'order_price');
        $appointments = $this->tableName($db, 'appointments');
        $orders = $this->tableName($db, 'orders');
        $prices = $this->tableName($db, 'prices');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            order_id int unsigned NOT NULL,
            price_id int unsigned NOT NULL,
            item_name varchar(255) NOT NULL,
            price_value mediumint unsigned NOT NULL,
            appointment_id int unsigned DEFAULT NULL,
            deleted_at timestamp NULL DEFAULT NULL,
            created_at timestamp NULL DEFAULT NULL,
            updated_at timestamp NULL DEFAULT NULL,
            quantity smallint DEFAULT '1',
            PRIMARY KEY (id),
            KEY wappo_orderp_oid_foreign (order_id),
            KEY wappo_orderp_pid_foreign (price_id),
            KEY wappo_orderp_aid_foreign (appointment_id),
            FOREIGN KEY (appointment_id) REFERENCES {$appointments} (id),
            FOREIGN KEY (order_id) REFERENCES {$orders} (id),
            FOREIGN KEY (price_id) REFERENCES {$prices} (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) throw new RuntimeException('Could not create wappo_order_price.');
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'order_price'));
    }
};
