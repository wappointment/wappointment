<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\LocationRepository;
use Wappointment\Repositories\ServiceRepository;
use Wappointment\Repositories\SetupRepository;

class FindAppointmentResourceAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private ServiceRepository $serviceRepository,
        private LocationRepository $locationRepository,
    ) {}

    public function handle(int $locationId): array
    {
        $setup = $this->setupRepository->load();
        $service = $this->serviceRepository->findByName((string) ($setup['service']['name'] ?? ''));
        if (!$service) {
            throw new \RuntimeException('The configured service has not been initialized.');
        }

        $location = $this->locationRepository->findAssigned((int) $service['id'], $locationId);
        if (!$location) {
            throw new \InvalidArgumentException('Select a delivery location configured for this service.');
        }

        return [$service, $location];
    }
}
