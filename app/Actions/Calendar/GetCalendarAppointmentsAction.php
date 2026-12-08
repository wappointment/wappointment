<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\AppointmentRepository;

class GetCalendarAppointmentsAction
{
    public function __construct(private AppointmentRepository $appointmentRepository) {}

    public function handle(int $calendarId, \DateTimeImmutable $start, \DateTimeImmutable $end): array
    {
        $rows = $this->appointmentRepository->findRange(
            $calendarId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s')
        );

        return array_map(static function (array $row): array {
            $clientName = trim((string) $row['client_name']);
            return [
                'id' => 'appointment-' . $row['id'],
                'title' => $clientName !== '' ? $clientName : (string) $row['email'],
                'start' => str_replace(' ', 'T', $row['start_at']),
                'end' => str_replace(' ', 'T', $row['end_at']),
                'extendedProps' => [
                    'kind' => 'appointment',
                    'email' => $row['email'],
                    'service' => $row['service_name'],
                    'status' => (int) $row['status'],
                    'canManage' => true,
                ],
            ];
        }, $rows);
    }
}
