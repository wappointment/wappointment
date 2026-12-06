<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class CreateInstallationTablesAction
{
    public function handle(): void
    {
        global $wpdb;

        $prefix = str_replace('`', '``', $wpdb->prefix);
        $table = static function (string $name) use ($prefix): string {
            return '`' . $prefix . 'wappo_' . $name . '`';
        };
        $collation = $wpdb->get_charset_collate();

        $clients = $table('clients');
        $calendars = $table('calendars');
        $services = $table('services');
        $locations = $table('locations');
        $appointments = $table('appointments');
        $orders = $table('orders');
        $prices = $table('prices');

        $schemas = [
            'clients' => "CREATE TABLE IF NOT EXISTS {$clients} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                email varchar(191) NOT NULL,
                name varchar(255) NOT NULL,
                options text DEFAULT NULL,
                deleted_at timestamp NULL DEFAULT NULL,
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY wappo_clients_email_unique (email)
            ) ENGINE=InnoDB {$collation}",
            'calendars' => "CREATE TABLE IF NOT EXISTS {$calendars} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                name varchar(255) NOT NULL,
                account_key varchar(255) DEFAULT NULL,
                wp_uid bigint unsigned NOT NULL DEFAULT '0',
                status tinyint unsigned NOT NULL DEFAULT '1',
                sorting tinyint unsigned NOT NULL DEFAULT '0',
                options text,
                availability mediumtext,
                deleted_at timestamp NULL DEFAULT NULL,
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB {$collation}",
            'services' => "CREATE TABLE IF NOT EXISTS {$services} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                name varchar(255) NOT NULL,
                sorting tinyint unsigned NOT NULL DEFAULT '0',
                options text,
                deleted_at timestamp NULL DEFAULT NULL,
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB {$collation}",
            'locations' => "CREATE TABLE IF NOT EXISTS {$locations} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                name varchar(255) NOT NULL,
                type tinyint unsigned NOT NULL DEFAULT '1',
                status tinyint NOT NULL DEFAULT '0',
                options text,
                deleted_at timestamp NULL DEFAULT NULL,
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB {$collation}",
            'appointments' => "CREATE TABLE IF NOT EXISTS {$appointments} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                start_at datetime NOT NULL,
                end_at datetime NOT NULL,
                type tinyint unsigned NOT NULL DEFAULT '0',
                status tinyint NOT NULL DEFAULT '0',
                edit_key varchar(32) DEFAULT NULL,
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                options text,
                staff_id int unsigned DEFAULT NULL,
                service_id int unsigned DEFAULT NULL,
                client_id int unsigned DEFAULT NULL,
                location_id int unsigned DEFAULT NULL,
                recurrent tinyint unsigned NOT NULL DEFAULT '0',
                parent int unsigned DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY unique_staff_id_status_start_end (staff_id, status, start_at, end_at),
                KEY wappo_appointments_client_id_foreign (client_id),
                KEY wappo_appointments_service_id_foreign (service_id),
                KEY wappo_appointments_location_id_foreign (location_id),
                FOREIGN KEY (client_id) REFERENCES {$clients} (id),
                FOREIGN KEY (location_id) REFERENCES {$locations} (id),
                FOREIGN KEY (service_id) REFERENCES {$services} (id)
            ) ENGINE=InnoDB {$collation}",
            'calendar_service' => "CREATE TABLE IF NOT EXISTS {$table('calendar_service')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                service_id int unsigned NOT NULL,
                calendar_id int unsigned NOT NULL,
                PRIMARY KEY (id),
                KEY wappo_calendar_service_service_id_foreign (service_id),
                KEY wappo_calendar_service_calendar_id_foreign (calendar_id),
                FOREIGN KEY (calendar_id) REFERENCES {$calendars} (id),
                FOREIGN KEY (service_id) REFERENCES {$services} (id)
            ) ENGINE=InnoDB {$collation}",
            'service_location' => "CREATE TABLE IF NOT EXISTS {$table('service_location')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                service_id int unsigned NOT NULL,
                location_id int unsigned NOT NULL,
                PRIMARY KEY (id),
                KEY wappo_service_location_service_id_foreign (service_id),
                KEY wappo_service_location_location_id_foreign (location_id),
                FOREIGN KEY (location_id) REFERENCES {$locations} (id),
                FOREIGN KEY (service_id) REFERENCES {$services} (id)
            ) ENGINE=InnoDB {$collation}",
            'statuses' => "CREATE TABLE IF NOT EXISTS {$table('statuses')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                type tinyint unsigned NOT NULL DEFAULT '0',
                start_at datetime NOT NULL,
                end_at datetime NOT NULL,
                recur tinyint unsigned NOT NULL DEFAULT '0',
                muted tinyint unsigned NOT NULL DEFAULT '0',
                source varchar(32) DEFAULT NULL,
                eventkey varchar(32) DEFAULT NULL,
                options text,
                staff_id int unsigned DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY unique_source_eventkey (source, eventkey),
                UNIQUE KEY unique_staff_id_type_start_end_source_eventkey (staff_id, type, start_at, end_at, source, eventkey)
            ) ENGINE=InnoDB {$collation}",
            'reminders' => "CREATE TABLE IF NOT EXISTS {$table('reminders')} (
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
            ) ENGINE=InnoDB {$collation}",
            'jobs' => "CREATE TABLE IF NOT EXISTS {$table('jobs')} (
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
            ) ENGINE=InnoDB {$collation}",
            'failed_jobs' => "CREATE TABLE IF NOT EXISTS {$table('failed_jobs')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                queue text NOT NULL,
                appointment_id int unsigned DEFAULT NULL,
                payload longtext NOT NULL,
                exception longtext NOT NULL,
                failed_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB {$collation}",
            'orders' => "CREATE TABLE IF NOT EXISTS {$orders} (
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
            ) ENGINE=InnoDB {$collation}",
            'prices' => "CREATE TABLE IF NOT EXISTS {$prices} (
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
            ) ENGINE=InnoDB {$collation}",
            'order_price' => "CREATE TABLE IF NOT EXISTS {$table('order_price')} (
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
            ) ENGINE=InnoDB {$collation}",
            'logs' => "CREATE TABLE IF NOT EXISTS {$table('logs')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                type tinyint unsigned NOT NULL DEFAULT '0',
                created_at timestamp NULL DEFAULT NULL,
                updated_at timestamp NULL DEFAULT NULL,
                options text,
                client_id int unsigned DEFAULT NULL,
                PRIMARY KEY (id),
                KEY wappo_logs_client_id_foreign (client_id),
                FOREIGN KEY (client_id) REFERENCES {$clients} (id)
            ) ENGINE=InnoDB {$collation}",
            'migrations' => "CREATE TABLE IF NOT EXISTS {$table('migrations')} (
                id int unsigned NOT NULL AUTO_INCREMENT,
                migration varchar(255) NOT NULL,
                batch int NOT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB {$collation}",
        ];

        $existingTables = $wpdb->get_col(
            $wpdb->prepare(
                'SHOW TABLES LIKE %s',
                $wpdb->esc_like($wpdb->prefix . 'wappo_') . '%'
            )
        );
        if ($wpdb->last_error !== '') {
            throw new \RuntimeException('Could not inspect plugin tables: ' . $wpdb->last_error);
        }
        $existingTables = array_fill_keys((array) $existingTables, true);

        foreach ($schemas as $name => $sql) {
            $fullName = $wpdb->prefix . 'wappo_' . $name;
            if (isset($existingTables[$fullName])) {
                continue;
            }
            if ($wpdb->query($sql) === false) {
                throw new \RuntimeException("Could not create {$fullName}: " . $wpdb->last_error);
            }
        }
    }
}