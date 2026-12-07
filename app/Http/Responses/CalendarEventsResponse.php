<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class CalendarEventsResponse extends DataObjectResponse
{
    public function __construct(
        public readonly array $events,
        public readonly array $configuration,
    ) {
        parent::__construct();
    }
}
