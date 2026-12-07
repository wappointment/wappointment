<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

class ParseCalendarDateTimeAction
{
    public function handle(string $value, \DateTimeZone $timezone): \DateTimeImmutable
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $value, $timezone);
        $errors = \DateTimeImmutable::getLastErrors();
        if (!$date || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $date->format('Y-m-d\TH:i') !== $value) {
            throw new \InvalidArgumentException('Enter a valid start and end date/time.');
        }
        return $date;
    }
}
