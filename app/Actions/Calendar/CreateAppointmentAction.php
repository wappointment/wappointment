<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\AppointmentRepository;

class CreateAppointmentAction
{
    public function __construct(private AppointmentRepository $appointmentRepository) {}

    public function handle(int $calendarId, int $serviceId, int $locationId, int $clientId, \DateTimeImmutable $start, \DateTimeImmutable $end): array
    {
        if ($this->appointmentRepository->hasConflict(
            $calendarId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s')
        )) {
            throw new \InvalidArgumentException('This time overlaps an existing appointment.');
        }

        $appointmentId = $this->appointmentRepository->create([
            'start_at' => $start->format('Y-m-d H:i:s'),
            'end_at' => $end->format('Y-m-d H:i:s'),
            'type' => 0,
            'status' => 1,
            'edit_key' => wp_generate_password(32, false, false),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
            'options' => wp_json_encode(['source' => 'admin_calendar']),
            'staff_id' => $calendarId,
            'service_id' => $serviceId,
            'client_id' => $clientId,
            'location_id' => $locationId,
            'recurrent' => 0,
        ]);
        if ($appointmentId < 1) {
            throw new \RuntimeException('Could not create the appointment.');
        }

        return ['id' => $appointmentId, 'kind' => 'appointment'];
    }
}
