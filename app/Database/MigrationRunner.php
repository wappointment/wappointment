<?php
declare(strict_types=1);

namespace Wappointment\Database;

class MigrationRunner
{
    public function __construct(private WpDbConnector $db) {}

    public function migrate(): void
    {
        $files = glob(WAPPOINTMENT_PATH . 'database/migrations/*.php') ?: [];
        sort($files);
        if ($files === []) {
            throw new \RuntimeException('No database migrations were found.');
        }

        $migrationTable = $this->tableName('migrations');
        if (!$this->db->tableExists('wappo_migrations')) {
            $first = $this->loadMigration($files[0]);
            $first->up($this->db);
        }

        $applied = $this->db->getCol(
            $this->db->prepare("SELECT migration FROM {$migrationTable}", [])
        );
        $applied = array_fill_keys($applied, true);
        $batch = $this->nextBatch($migrationTable);

        foreach ($files as $file) {
            $migration = $this->loadMigration($file);
            $name = basename($file, '.php');
            if (isset($applied[$name])) {
                continue;
            }

            $migration->up($this->db);
            $this->db->insert(
                $this->db->getPrefix() . 'wappo_migrations',
                ['migration' => $name, 'batch' => $batch]
            );
        }
    }

    public function rollback(?int $batch = null): void
    {
        $migrationTable = $this->tableName('migrations');
        if (!$this->db->tableExists('wappo_migrations')) {
            return;
        }

        if ($batch === null) {
            $batch = (int) $this->db->getVar(
                $this->db->prepare("SELECT COALESCE(MAX(batch), 0) FROM {$migrationTable}", [])
            );
        }

        if ($batch < 1) {
            return;
        }

        $names = $this->db->getCol(
            $this->db->prepare(
                "SELECT migration FROM {$migrationTable} WHERE batch = %d",
                [$batch]
            )
        );

        $this->db->query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            rsort($names);
            foreach ($names as $name) {
                $file = WAPPOINTMENT_PATH . 'database/migrations/' . $name . '.php';
                if (!is_file($file)) {
                    throw new \RuntimeException('Could not find migration: ' . $name);
                }
                $this->loadMigration($file)->down($this->db);
                if ($name === '2026_12_07_000001_create_migrations_table') {
                    continue;
                }
                $this->db->delete(
                    $this->db->getPrefix() . 'wappo_migrations',
                    ['migration' => $name, 'batch' => $batch]
                );
            }
        } finally {
            $this->db->query('SET FOREIGN_KEY_CHECKS = 1');
        }
    }

    private function loadMigration(string $file): Migration
    {
        $migration = require $file;
        if (!$migration instanceof Migration) {
            throw new \RuntimeException('Invalid migration file: ' . basename($file));
        }
        return $migration;
    }

    private function tableName(string $name): string
    {
        $prefix = str_replace('`', '``', $this->db->getPrefix());
        return '`' . $prefix . 'wappo_' . $name . '`';
    }

    private function nextBatch(string $migrationTable): int
    {
        $batch = $this->db->getVar(
            $this->db->prepare("SELECT COALESCE(MAX(batch), 0) + 1 FROM {$migrationTable}", [])
        );
        return (int) $batch;
    }
}
