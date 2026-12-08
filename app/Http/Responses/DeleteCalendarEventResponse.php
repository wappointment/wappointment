<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class DeleteCalendarEventResponse extends DataObjectResponse
{
    public function __construct(
        public readonly string $eventId,
        public readonly string $kind,
        public readonly bool $recurrent,
    ) {
        parent::__construct();
    }
}