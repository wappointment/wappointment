<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\AppointmentRepository;

class RescheduleCalendarAppointmentAction
{
    public function __construct(
        private AppointmentRepository $appointments,
        private FindCalendarAction $findCalendar,
        private ParseCalendarDateRangeAction $parseDateRange,
    ) {}

    public function handle(string $eventId, string $startValue, string $endValue): int
    {
        if (!preg_match('/^appointment-(\d+)$/', $eventId, $match)) {
            throw new \InvalidArgumentException('The appointment identifier is invalid.');
        }

        [$start, $end] = $this->parseDateRange->handle($startValue, $endValue);
        $appointmentId = (int) $match[1];
        $calendarId = $this->findCalendar->handle();
        $appointment = $this->appointments->findForCalendar($appointmentId, $calendarId);
        if (!$appointment) {
            throw new \RuntimeException('Appointment not found.', 404);
        }

        $options = json_decode((string) ($appointment['options'] ?? ''), true);
        if (is_array($options) && !empty($options['calendar_deleted'])) {
            throw new \RuntimeException('Appointment not found.', 404);
        }

        if ($this->appointments->hasConflictExcept(
            $calendarId,
            $start->format('Y-m-d H:i:s'),
            $end->format('Y-m-d H:i:s'),
            $appointmentId,
        )) {
            throw new \InvalidArgumentException('This time overlaps an existing appointment.');
        }

        $updated = $this->appointments->updateForCalendar($appointmentId, $calendarId, [
            'start_at' => $start->format('Y-m-d H:i:s'),
            'end_at' => $end->format('Y-m-d H:i:s'),
            'updated_at' => current_time('mysql'),
        ]);
        if ($updated < 1) {
            throw new \RuntimeException('Could not reschedule the appointment.');
        }

        return $appointmentId;
    }
}