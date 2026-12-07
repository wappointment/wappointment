<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\StatusRepository;

class CreateStatusAction
{
    public function __construct(private StatusRepository $statusRepository) {}

    public function handle(int $calendarId, string $kind, array $input, \DateTimeImmutable $start, \DateTimeImmutable $end, string $timezone): array
    {
        $repeatWeekly = $input['repeat_weekly'] ?? false;
        if (!is_bool($repeatWeekly)) {
            throw new \InvalidArgumentException('The repeat option must be true or false.');
        }

        $repeatUntil = null;
        if ($repeatWeekly && !empty($input['repeat_until'])) {
            $untilDate = \DateTimeImmutable::createFromFormat('!Y-m-d', (string) $input['repeat_until'], $start->getTimezone());
            $errors = \DateTimeImmutable::getLastErrors();
            if (!$untilDate || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $untilDate->format('Y-m-d') !== $input['repeat_until']) {
                throw new \InvalidArgumentException('Enter a valid repeat end date.');
            }
            if ($untilDate < $start->setTime(0, 0)) {
                throw new \InvalidArgumentException('The repeat end date must be on or after the first occurrence.');
            }
            $repeatUntil = $untilDate->format('Y-m-d');
        }

        $options = [
            'kind' => $kind,
            'title' => $kind === 'availability' ? 'Available' : 'Busy',
            'timezone' => $timezone,
        ];
        if ($repeatUntil !== null) {
            $options['repeat_until'] = $repeatUntil;
        }

        $statusId = $this->statusRepository->create([
            'type' => $kind === 'availability' ? 0 : 1,
            'start_at' => $start->format('Y-m-d H:i:s'),
            'end_at' => $end->format('Y-m-d H:i:s'),
            'recur' => $repeatWeekly ? 1 : 0,
            'muted' => 0,
            'source' => 'wappointment_admin',
            'eventkey' => bin2hex(random_bytes(16)),
            'options' => wp_json_encode($options),
            'staff_id' => $calendarId,
        ]);
        if ($statusId < 1) {
            throw new \RuntimeException('Could not save the calendar time.');
        }

        return ['id' => $statusId, 'kind' => $kind, 'recurrent' => $repeatWeekly];
    }
}
