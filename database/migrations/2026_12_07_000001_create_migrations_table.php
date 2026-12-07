<?php
declare(strict_types=1);

use Wappointment\Database\Migration;
use Wappointment\Database\WpDbConnector;

return new class extends Migration {
    public function up(WpDbConnector $db): void
    {
        $table = $this->tableName($db, 'migrations');
        $sql = "CREATE TABLE IF NOT EXISTS {$table} (
            id int unsigned NOT NULL AUTO_INCREMENT,
            migration varchar(255) NOT NULL,
            batch int NOT NULL,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB {$db->getCharsetCollate()}";
        if ($db->query($sql) === false) {
            throw new RuntimeException('Could not create the migrations table.');
        }
    }

    public function down(WpDbConnector $db): void
    {
        $db->query('DROP TABLE IF EXISTS ' . $this->tableName($db, 'migrations'));
    }
};
