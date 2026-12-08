<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\AppointmentRepository;
use Wappointment\Repositories\SetupRepository;
use Wappointment\Repositories\StatusRepository;

class DeleteCalendarEventAction
{
    public function __construct(
        private AppointmentRepository $appointments,
        private StatusRepository $statuses,
        private SetupRepository $setupRepository,
        private FindCalendarAction $findCalendar,
    ) {}

    public function handle(string $eventId): array
    {
        $calendarId = $this->findCalendar->handle();

        if (preg_match('/^appointment-(\d+)$/', $eventId, $match)) {
            $appointment = $this->appointments->findForCalendar((int) $match[1], $calendarId);
            if (!$appointment) {
                throw new \RuntimeException('Calendar event not found.', 404);
            }
            $options = json_decode((string) ($appointment['options'] ?? ''), true);
            $options = is_array($options) ? $options : [];
            if (!empty($options['calendar_deleted'])) {
                throw new \RuntimeException('Calendar event not found.', 404);
            }
            $options['calendar_deleted'] = true;
            $this->appointments->updateForCalendar((int) $match[1], $calendarId, [
                'options' => wp_json_encode($options),
                'status' => 0,
                'updated_at' => current_time('mysql'),
            ]);
            return ['kind' => 'appointment', 'recurrent' => false];
        }

        if (preg_match('/^status-(\d+)(?:-(\d{8}))?$/', $eventId, $match)) {
            $statusId = (int) $match[1];
            $status = $this->statuses->findForCalendar($statusId, $calendarId);
            if (!$status) {
                throw new \RuntimeException('Calendar event not found.', 404);
            }
            $recurrent = (int) $status['recur'] === 1;
            if ($recurrent) {
                $date = $match[2] ?? '';
                $this->validateOccurrenceDate($date);
                $options = $this->decodeOptions($status['options'] ?? null);
                $options['exceptions'][$date] = ['deleted' => true];
                $this->statuses->updateForCalendar($statusId, $calendarId, ['options' => wp_json_encode($options)]);
            } else {
                $this->statuses->deleteForCalendar($statusId, $calendarId);
            }
            return ['kind' => $this->statusKind($status), 'recurrent' => $recurrent];
        }

        if (preg_match('/^setup-availability-(\d{8})-(\d+)$/', $eventId, $match)) {
            $date = $match[1];
            $this->validateOccurrenceDate($date);
            $index = (int) $match[2];
            $state = $this->setupRepository->load();
            $day = strtolower((new \DateTimeImmutable($date))->format('l'));
            if (!isset($state['availability']['schedule'][$day][$index])) {
                throw new \RuntimeException('Calendar event not found.', 404);
            }
            $state['availability']['exceptions'][$date . '-' . $index] = ['deleted' => true];
            $this->setupRepository->save($state);
            return ['kind' => 'availability', 'recurrent' => true];
        }

        throw new \InvalidArgumentException('The calendar event identifier is invalid.');
    }

    private function validateOccurrenceDate(string $date): void
    {
        $parsed = \DateTimeImmutable::createFromFormat('!Ymd', $date);
        $errors = \DateTimeImmutable::getLastErrors();
        if (!$parsed || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $parsed->format('Ymd') !== $date) {
            throw new \InvalidArgumentException('The calendar occurrence date is invalid.');
        }
    }

    private function decodeOptions(mixed $options): array
    {
        $decoded = json_decode((string) $options, true);
        return is_array($decoded) ? $decoded : [];
    }

    private function statusKind(array $status): string
    {
        $options = $this->decodeOptions($status['options'] ?? null);
        return $options['kind'] ?? ((int) $status['type'] === 0 ? 'availability' : 'busy');
    }
}