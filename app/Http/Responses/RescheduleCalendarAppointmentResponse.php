<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class RescheduleCalendarAppointmentResponse extends DataObjectResponse
{
    public function __construct(public readonly int $id)
    {
        parent::__construct();
    }
}