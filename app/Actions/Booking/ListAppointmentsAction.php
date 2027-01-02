<?php
declare(strict_types=1);

namespace Wappointment\Actions\Booking;

use Wappointment\Repositories\BookingRepository;
use Wappointment\Auth\AccessPolicy;
use Wappointment\Booking\BookingException;
use Wappointment\Booking\Availability;
use Wappointment\System\Settings;

class ListAppointmentsAction
{
    public function __construct(
        private BookingRepository $repository,
        private AccessPolicy $access,
        private Availability $availability,
        private Settings $settings
    ) {}

    public function handle(array $filters = []): array
    {
        $from = $filters['from'] ?? null;
        $to = $filters['to'] ?? null;
        if (($from === null) !== ($to === null)) {
            throw new BookingException(__('Both range boundaries are required.', 'wappointment'), 400);
        }
        if ($from !== null && ($to <= $from || $to - $from > YEAR_IN_SECONDS)) {
            throw new BookingException(__('Appointment range must be positive and no longer than one year.', 'wappointment'), 400);
        }

        $owner = $this->access->appointmentOwner();
        $result = $this->repository->adminAppointments($owner, $filters);
        if ($from === null) {
            return $result;
        }
        if ($to - $from > 8 * DAY_IN_SECONDS) {
            foreach ($result['calendars'] as &$calendar) {
                $calendar['availability_error'] = __('Select a week to see bookable times.', 'wappointment');
            }
            unset($calendar);
            return $result;
        }
        $options = array_column($this->repository->adminCalendarOptions($owner), null, 'id');
        $settings = $this->settings->all();
        $now = time();
        foreach ($result['calendars'] as &$calendar) {
            $calendar['available_slots'] = [];
            $calendar['available_intervals'] = [];
            try {
                $stored = $options[(int) $calendar['id']] ?? null;
                if ($stored === null) {
                    throw new BookingException(__('This calendar is no longer available. Reload the calendar.', 'wappointment'), 409);
                }
                $zone = $stored['options']['timezone'] ?? 'UTC';
                if (!is_string($zone) || !in_array($zone, \DateTimeZone::listIdentifiers(), true)) {
                    throw new BookingException(__('Invalid calendar timezone. Review its settings.', 'wappointment'), 409);
                }
                $timezone = new \DateTimeZone($zone);
                [$busy, $extra] = $this->repository->intervals((int) $calendar['id'], $from, $to);
                $day = (new \DateTimeImmutable('@' . $from))->setTimezone($timezone)->setTime(0, 0);
                for (; $day->getTimestamp() < $to; $day = $day->modify('+1 day')) {
                    foreach ($this->availability->windows($day, $stored, $busy, $extra) as [$start, $end]) {
                        $start = max($from, $start);
                        $end = min($to, $end);
                        if ($start < $end) {
                            $calendar['available_intervals'][] = ['start' => $start, 'end' => $end];
                        }
                    }
                    $slots = $this->availability->slots(
                        $day->format('Y-m-d'), $stored, (int) ($filters['calendar_duration'] ?? 60),
                        (int) $settings['buffer_time'], $settings, $busy, $extra, $now
                    );
                    foreach ($slots as $slot) {
                        if ($slot['start'] >= $from && $slot['reserved_until'] <= $to) {
                            $calendar['available_slots'][] = $slot;
                        }
                    }
                }
            } catch (BookingException $error) {
                $calendar['available_slots'] = [];
                $calendar['available_intervals'] = [];
                $calendar['availability_error'] = $error->getMessage();
            }
        }
        unset($calendar);
        return $result;
    }
}
