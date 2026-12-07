<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

use Wappointment\Repositories\CalendarRepository;
use Wappointment\Repositories\CalendarServiceRepository;
use Wappointment\Repositories\LocationRepository;
use Wappointment\Repositories\ServiceLocationRepository;
use Wappointment\Repositories\ServiceRepository;
use Wappointment\Repositories\SetupRepository;

class BootstrapCalendarResourcesAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private CalendarRepository $calendarRepository,
        private ServiceRepository $serviceRepository,
        private LocationRepository $locationRepository,
        private CalendarServiceRepository $calendarServiceRepository,
        private ServiceLocationRepository $serviceLocationRepository,
        private BuildSetupLocationsAction $buildLocations,
    ) {}

    public function handle(): void
    {
        if ($this->setupRepository->calendarResourcesInitialized()) {
            return;
        }

        $setup = $this->setupRepository->load();
        if ((int) ($setup['step'] ?? 0) < 4) {
            return;
        }

        $availability = $setup['availability'] ?? [];
        $service = $setup['service'] ?? [];
        $userId = (int) ($availability['user_id'] ?? 0);
        if ($userId < 1 || empty($availability['schedule']) || empty($service['name'])) {
            throw new \RuntimeException('Completed setup is missing calendar or service data.');
        }

        $calendarId = $this->calendarRepository->ensure($availability, $userId);
        $serviceId = $this->serviceRepository->ensure($service);
        $this->calendarServiceRepository->attach($calendarId, $serviceId);

        foreach ($this->buildLocations->handle($service) as $location) {
            $locationId = $this->locationRepository->ensure($location);
            $this->serviceLocationRepository->attach($serviceId, $locationId);
        }

        $this->setupRepository->markCalendarResourcesInitialized();
    }
}
