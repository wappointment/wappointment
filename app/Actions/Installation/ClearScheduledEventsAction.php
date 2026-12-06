<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class ClearScheduledEventsAction
{
    public function handle(): void
    {
        if (!function_exists('_get_cron_array')) {
            return;
        }

        foreach ((array) _get_cron_array() as $timestamp => $hooks) {
            foreach ($hooks as $hook => $events) {
                if (!preg_match('/^(wappointment|wappo)_/', $hook)) {
                    continue;
                }

                foreach ($events as $event) {
                    wp_unschedule_event((int) $timestamp, $hook, $event['args'] ?? []);
                }
            }
        }
    }
}