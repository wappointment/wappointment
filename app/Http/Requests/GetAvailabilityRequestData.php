<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\Http\Attributes\Date;
use Wappointment\Http\Attributes\Max;
use Wappointment\Http\Attributes\Min;
use Wappointment\Http\Attributes\Pattern;
use Wappointment\System\Optional;

class GetAvailabilityRequestData extends RequestData
{
    public function __construct(
        #[Date] public readonly string $date,
        #[Min(1)] public readonly int|Optional $service_id = Optional::Missing,
        #[Min(1)] public readonly int|Optional $calendar_id = Optional::Missing,
        #[Min(1)] public readonly int|Optional $location_id = Optional::Missing,
        #[Min(5), Max(1440)] public readonly int|Optional $duration = Optional::Missing,
        #[Pattern('^[a-f0-9]{32}$')] public readonly string|Optional $edit_key = Optional::Missing,
        public readonly bool $first_available = false,
        #[Date] public readonly string|Optional $end_date = Optional::Missing,
        public readonly bool $availability_bounds = false,
    ) {}

    protected function validate(): void
    {
        $selection = [$this->service_id, $this->calendar_id, $this->location_id, $this->duration];
        $selectionCount = count(array_filter($selection, static fn(int|Optional $value): bool => !$value instanceof Optional));
        $hasEditKey = is_string($this->edit_key);
        if (($hasEditKey && $selectionCount !== 0) || (!$hasEditKey && $selectionCount !== count($selection))) {
            throw new \InvalidArgumentException('Supply either the complete booking selection or an edit_key, not both.');
        }
        if ($hasEditKey && $this->first_available) {
            throw new \InvalidArgumentException('First available search is only supported for new bookings.');
        }
        if (is_string($this->end_date) && ($hasEditKey || $this->first_available)) {
            throw new \InvalidArgumentException('Date ranges are only supported for new bookings.');
        }
        if ($this->availability_bounds && ($hasEditKey || $this->first_available || is_string($this->end_date))) {
            throw new \InvalidArgumentException('Availability bounds are only supported for new bookings without a date range.');
        }
    }
}
