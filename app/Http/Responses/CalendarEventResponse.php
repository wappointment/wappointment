<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class CalendarEventResponse extends DataObjectResponse
{
    public function __construct(
        public readonly int $id,
        public readonly string $kind,
        public readonly ?bool $recurrent = null,
        int $status = 200,
    ) {
        parent::__construct($status);
    }
}
