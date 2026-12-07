<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class BuildSetupLocationsAction
{
    public function handle(array $service): array
    {
        $locations = [];
        if (!empty($service['video'])) {
            $locations[] = [
                'name' => 'Video meeting',
                'type' => 5,
                'options' => ['type' => $service['provider']],
            ];
        }
        if (!empty($service['address_enabled'])) {
            $locations[] = [
                'name' => 'At a Location',
                'type' => 1,
                'options' => ['type' => 'physical', 'address' => $service['address']],
            ];
        }
        if (!empty($service['phone'])) {
            $locations[] = [
                'name' => 'By Phone',
                'type' => 2,
                'options' => [
                    'type' => 'phone',
                    'countries' => array_values(array_filter(array_map('trim', explode(',', $service['countries'] ?? '')))),
                ],
            ];
        }

        return $locations;
    }
}
