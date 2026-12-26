<?php
declare(strict_types=1);

namespace Wappointment\Actions\Booking;

use Wappointment\Booking\Availability;
use Wappointment\Booking\BookingException;
use Wappointment\Http\Requests\BookingRequestData;
use Wappointment\Repositories\BookingRepository;
use Wappointment\System\Settings;

class GetAvailableSlotsAction
{
    public function __construct(
        private ValidateBookingSelectionAction $selection,
        private BookingRepository $repository,
        private Availability $availability,
        private Settings $settings
    ) {}

    public function handle(BookingRequestData $input, int $exclude = 0, ?int $bufferOverride = null): array
    {
        [$service, $calendar] = $this->selection->handle($input);
        $date = $input->date;
        $duration = $input->duration;
        $buffer = $this->buffer($service, $duration);
        $timezone = new \DateTimeZone($calendar['options']['timezone'] ?? 'UTC');
        $day = \DateTimeImmutable::createFromFormat('!Y-m-d', $date, $timezone);
        if (!$day || $day->format('Y-m-d') !== $date) {
            throw new BookingException(__('Choose a valid date.', 'wappointment'));
        }
        $buffer = $bufferOverride ?? $buffer;
        [$busy, $extra] = $this->repository->intervals(
            (int) $calendar['id'], $day->getTimestamp(), $day->modify('+1 day')->getTimestamp(), $exclude
        );
        return [
            'timezone' => $timezone->getName(),
            'slots' => $this->availability->slots($date, $calendar, $duration, $buffer, $this->settings->all(), $busy, $extra, time()),
        ];
    }

    public function firstAvailable(BookingRequestData $input): array
    {
        [$service, $calendar] = $this->selection->handle($input);
        $timezone = new \DateTimeZone($calendar['options']['timezone'] ?? 'UTC');
        $day = \DateTimeImmutable::createFromFormat('!Y-m-d', $input->date, $timezone);
        if (!$day || $day->format('Y-m-d') !== $input->date) {
            throw new BookingException(__('Choose a valid date.', 'wappointment'));
        }
        $buffer = $this->buffer($service, $input->duration);
        $settings = $this->settings->all();
        $now = time();
        // Validate the calendar and settings before using its booking horizon.
        $this->availability->slots($input->date, $calendar, $input->duration, $buffer, $settings, [], [], $now);
        $today = (new \DateTimeImmutable('@' . $now))->setTimezone($timezone)->setTime(0, 0);
        $lastDay = $today->modify('+' . (int) ($calendar['options']['avb'] ?? 60) . ' days');
        if ($day < $today) {
            $day = $today;
        }
        if ($day <= $lastDay) {
            [$busy, $extra] = $this->repository->intervals(
                (int) $calendar['id'], $day->getTimestamp(), $lastDay->modify('+1 day')->getTimestamp()
            );
            for (; $day <= $lastDay; $day = $day->modify('+1 day')) {
                $date = $day->format('Y-m-d');
                $slots = $this->availability->slots($date, $calendar, $input->duration, $buffer, $settings, $busy, $extra, $now);
                if ($slots !== []) {
                    return ['timezone' => $timezone->getName(), 'date' => $date, 'slots' => $slots];
                }
            }
        }
        return ['timezone' => $timezone->getName(), 'date' => $input->date, 'slots' => []];
    }

    public function availableDates(BookingRequestData $input, string $endDate): array
    {
        [$service, $calendar] = $this->selection->handle($input);
        $timezone = new \DateTimeZone($calendar['options']['timezone'] ?? 'UTC');
        $first = \DateTimeImmutable::createFromFormat('!Y-m-d', $input->date, $timezone);
        $last = \DateTimeImmutable::createFromFormat('!Y-m-d', $endDate, $timezone);
        if (!$first || !$last || $first->format('Y-m-d') !== $input->date || $last->format('Y-m-d') !== $endDate
            || $last < $first || $first->diff($last)->days > 41) {
            throw new BookingException(__('Choose a date range of at most 42 days.', 'wappointment'));
        }
        $buffer = $this->buffer($service, $input->duration);
        $settings = $this->settings->all();
        $now = time();
        [$busy, $extra] = $this->repository->intervals(
            (int) $calendar['id'], $first->getTimestamp(), $last->modify('+1 day')->getTimestamp()
        );
        $dates = [];
        for ($day = $first; $day <= $last; $day = $day->modify('+1 day')) {
            $date = $day->format('Y-m-d');
            if ($this->availability->slots($date, $calendar, $input->duration, $buffer, $settings, $busy, $extra, $now) !== []) {
                $dates[] = $date;
            }
        }
        return ['timezone' => $timezone->getName(), 'slots' => [], 'available_dates' => $dates];
    }

    public function availableBounds(BookingRequestData $input): array
    {
        [$service, $calendar] = $this->selection->handle($input);
        $timezone = new \DateTimeZone($calendar['options']['timezone'] ?? 'UTC');
        $buffer = $this->buffer($service, $input->duration);
        $settings = $this->settings->all();
        $now = time();
        $today = (new \DateTimeImmutable('@' . $now))->setTimezone($timezone)->setTime(0, 0);
        $this->availability->slots($today->format('Y-m-d'), $calendar, $input->duration, $buffer, $settings, [], [], $now);
        $lastDay = $today->modify('+' . (int) ($calendar['options']['avb'] ?? 60) . ' days');
        [$busy, $extra] = $this->repository->intervals(
            (int) $calendar['id'], $today->getTimestamp(), $lastDay->modify('+1 day')->getTimestamp()
        );
        $first = null;
        $last = null;
        for ($day = $today; $day <= $lastDay; $day = $day->modify('+1 day')) {
            $date = $day->format('Y-m-d');
            if ($this->availability->slots($date, $calendar, $input->duration, $buffer, $settings, $busy, $extra, $now) !== []) {
                $first = $date;
                break;
            }
        }
        if ($first !== null) {
            for ($day = $lastDay; $day->format('Y-m-d') >= $first; $day = $day->modify('-1 day')) {
                $date = $day->format('Y-m-d');
                if ($this->availability->slots($date, $calendar, $input->duration, $buffer, $settings, $busy, $extra, $now) !== []) {
                    $last = $date;
                    break;
                }
            }
        }
        return ['timezone' => $timezone->getName(), 'slots' => [], 'first_available_date' => $first, 'last_available_date' => $last];
    }

    private function buffer(array $service, int $duration): int
    {
        $buffer = (int) $this->settings->get('buffer_time', 0);
        foreach ($service['options']['durations'] as $row) {
            if ((int) $row['duration'] === $duration && isset($row['buffer_time'])) {
                $buffer = (int) $row['buffer_time'];
            }
        }
        return $buffer;
    }
}
