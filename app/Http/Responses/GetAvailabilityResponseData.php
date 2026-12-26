<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\Attributes\CollectionOf;
use Wappointment\Http\Data\AvailableSlotData;
use Wappointment\System\Optional;

class GetAvailabilityResponseData extends ResponseData
{
    /** @param list<AvailableSlotData> $slots */
    public function __construct(
        public readonly string $timezone,
        #[CollectionOf(AvailableSlotData::class)] public readonly array $slots,
        public readonly string|Optional $date = Optional::Missing,
        #[CollectionOf('string')] public readonly array|Optional $available_dates = Optional::Missing,
        public readonly string|null|Optional $first_available_date = Optional::Missing,
        public readonly string|null|Optional $last_available_date = Optional::Missing,
    ) {}
}
