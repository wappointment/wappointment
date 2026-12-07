<?php
declare(strict_types=1);

namespace Wappointment\Database;

abstract class Migration
{
    abstract public function up(WpDbConnector $db): void;

    public function down(WpDbConnector $db): void
    {
        // Optional. Add table-specific rollback SQL in migrations that support it.
    }

    protected function tableName(WpDbConnector $db, string $name): string
    {
        $prefix = str_replace('`', '``', $db->getPrefix());
        return '`' . $prefix . 'wappo_' . $name . '`';
    }
}
