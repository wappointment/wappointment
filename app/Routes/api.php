<?php
declare(strict_types=1);

use Wappointment\Controllers\Api\JobsController;
use Wappointment\Controllers\Api\Clients\ListClientsController;
use Wappointment\Controllers\Api\Clients\CreateClientController;
use Wappointment\Controllers\Api\Clients\UpdateClientController;
use Wappointment\Controllers\Api\Clients\DeleteClientController;
use Wappointment\Controllers\Api\Settings\GetSettingsController;
use Wappointment\Controllers\Api\Settings\SaveSettingsController;
use Wappointment\Controllers\Api\Settings\GetSettingController;
use Wappointment\Controllers\Api\Setup\GetSetupController;
use Wappointment\Controllers\Api\Setup\StartSetupController;
use Wappointment\Controllers\Api\Setup\SaveAvailabilityController;
use Wappointment\Controllers\Api\Setup\SaveServiceController;
use Wappointment\Controllers\Api\Setup\FinishSetupController;
use Wappointment\Controllers\Api\Installation\ResetInstallationController;
use Wappointment\Controllers\Api\Calendar\GetCalendarEventsController;
use Wappointment\Controllers\Api\Calendar\CreateCalendarEventController;
use Wappointment\Controllers\Api\Calendar\DeleteCalendarEventController;
use Wappointment\Controllers\Api\Calendar\RescheduleCalendarAppointmentController;

return [
    ['name' => 'setup.get', 'method' => 'GET', 'path' => '/setup', 'controller' => GetSetupController::class, 'cacheable' => false],
    ['name' => 'setup.start', 'method' => 'POST', 'path' => '/setup/start', 'controller' => StartSetupController::class, 'cacheable' => false],
    ['name' => 'setup.availability', 'method' => 'POST', 'path' => '/setup/availability', 'controller' => SaveAvailabilityController::class, 'cacheable' => false],
    ['name' => 'setup.service', 'method' => 'POST', 'path' => '/setup/service', 'controller' => SaveServiceController::class, 'cacheable' => false],
    ['name' => 'setup.finish', 'method' => 'POST', 'path' => '/setup/finish', 'controller' => FinishSetupController::class, 'cacheable' => false],
    ['name' => 'installation.reset', 'method' => 'POST', 'path' => '/installation/reset', 'controller' => ResetInstallationController::class, 'cacheable' => false],
    ['name' => 'calendar.events', 'method' => 'GET', 'path' => '/calendar/events', 'controller' => GetCalendarEventsController::class, 'cacheable' => false],
    ['name' => 'calendar.events.create', 'method' => 'POST', 'path' => '/calendar/events', 'controller' => CreateCalendarEventController::class, 'cacheable' => false],
    ['name' => 'calendar.events.delete', 'method' => 'DELETE', 'path' => '/calendar/events/(?P<event_id>[a-zA-Z0-9-]+)', 'controller' => DeleteCalendarEventController::class, 'cacheable' => false],
    ['name' => 'calendar.appointments.reschedule', 'method' => 'PATCH', 'path' => '/calendar/appointments/(?P<event_id>appointment-\d+)/reschedule', 'controller' => RescheduleCalendarAppointmentController::class, 'cacheable' => false],
    [
        'name' => 'jobs.list',
        'method' => 'GET',
        'path' => '/jobs',
        'controller' => JobsController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'clients.list',
        'method' => 'GET',
        'path' => '/clients',
        'controller' => ListClientsController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'clients.create',
        'method' => 'POST',
        'path' => '/clients',
        'controller' => CreateClientController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'clients.update',
        'method' => 'PUT',
        'path' => '/clients/(?P<id>\d+)',
        'controller' => UpdateClientController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'clients.delete',
        'method' => 'DELETE',
        'path' => '/clients/(?P<id>\d+)',
        'controller' => DeleteClientController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'settings.list',
        'method' => 'GET',
        'path' => '/settings',
        'controller' => GetSettingsController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'settings.save',
        'method' => 'POST',
        'path' => '/settings',
        'controller' => SaveSettingsController::class,
        'cacheable' => false,
    ],
    [
        'name' => 'settings.get',
        'method' => 'GET',
        'path' => '/settings/(?P<name>[a-zA-Z0-9_-]+)',
        'controller' => GetSettingController::class,
        'cacheable' => false,
    ],
];
