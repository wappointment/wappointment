<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\LocationRepository;
use Wappointment\Repositories\ServiceRepository;
use Wappointment\Repositories\SetupRepository;

class GetCalendarConfigurationAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private ServiceRepository $serviceRepository,
        private LocationRepository $locationRepository,
    ) {}

    public function handle(): array
    {
        $setup = $this->setupRepository->load();
        $service = $this->serviceRepository->findByName((string) ($setup['service']['name'] ?? ''));
        $locations = $service ? $this->locationRepository->findForService((int) $service['id']) : [];
        $serviceOptions = $service ? json_decode((string) $service['options'], true) : [];

        return [
            'timezone' => $setup['availability']['timezone'] ?? wp_timezone_string(),
            'service' => $service ? [
                'id' => (int) $service['id'],
                'name' => $service['name'],
                'duration' => (int) ($serviceOptions['duration'] ?? $setup['service']['duration'] ?? 60),
            ] : null,
            'locations' => array_map(static fn(array $location): array => [
                'id' => (int) $location['id'],
                'name' => $location['name'],
                'type' => (int) $location['type'],
            ], $locations),
        ];
    }
}
