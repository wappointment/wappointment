<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class DeleteInstallationDataAction
{
    private const TABLES = [
        'wappo_appointments',
        'wappo_calendar_service',
        'wappo_calendars',
        'wappo_clients',
        'wappo_failed_jobs',
        'wappo_jobs',
        'wappo_locations',
        'wappo_logs',
        'wappo_migrations',
        'wappo_order_price',
        'wappo_orders',
        'wappo_prices',
        'wappo_reminders',
        'wappo_service_location',
        'wappo_services',
        'wappo_statuses',
    ];

    public function handle(): void
    {
        global $wpdb;

        $this->dropPluginTables($wpdb);
        $this->deletePluginOptions($wpdb);
        $this->deletePluginUserMeta($wpdb);
    }

    private function dropPluginTables(\wpdb $wpdb): void
    {
        $prefix = str_replace('`', '``', $wpdb->prefix);
        $tables = array_map(
            static fn(string $table): string => '`' . $prefix . $table . '`',
            self::TABLES
        );

        if ($wpdb->query('SET FOREIGN_KEY_CHECKS = 0') === false) {
            throw new \RuntimeException('Could not disable foreign key checks.');
        }

        try {
            if ($wpdb->query('DROP TABLE IF EXISTS ' . implode(', ', $tables)) === false) {
                throw new \RuntimeException('Could not drop plugin tables: ' . $wpdb->last_error);
            }
        } finally {
            $wpdb->query('SET FOREIGN_KEY_CHECKS = 1');
        }
    }

    private function deletePluginOptions(\wpdb $wpdb): void
    {
        $prefixes = [
            'wappointment_',
            '_transient_wappointment_',
            '_transient_timeout_wappointment_',
            '_site_transient_wappointment_',
            '_site_transient_timeout_wappointment_',
            $wpdb->prefix . 'wappointment_',
        ];
        $patterns = array_map(static fn(string $prefix): string => $wpdb->esc_like($prefix) . '%', $prefixes);
        $conditions = implode(' OR ', array_fill(0, count($patterns), 'option_name LIKE %s'));
        $query = $wpdb->prepare("DELETE FROM {$wpdb->options} WHERE {$conditions}", $patterns);

        if ($wpdb->query($query) === false) {
            throw new \RuntimeException('Could not delete plugin options: ' . $wpdb->last_error);
        }
    }

    private function deletePluginUserMeta(\wpdb $wpdb): void
    {
        $prefixes = ['wappointment_', $wpdb->prefix . 'wappointment_'];
        $patterns = array_map(static fn(string $prefix): string => $wpdb->esc_like($prefix) . '%', $prefixes);
        $conditions = implode(' OR ', array_fill(0, count($patterns), 'meta_key LIKE %s'));
        $query = $wpdb->prepare("DELETE FROM {$wpdb->usermeta} WHERE {$conditions}", $patterns);

        if ($wpdb->query($query) === false) {
            throw new \RuntimeException('Could not delete plugin user preferences: ' . $wpdb->last_error);
        }
    }
}