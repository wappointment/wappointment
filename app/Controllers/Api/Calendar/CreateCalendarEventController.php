<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\DataObjectResponse;
use Wappointment\Http\Requests\CreateCalendarEventRequestData;
use Wappointment\UseCases\Calendar\CreateCalendarEventUseCase;

class CreateCalendarEventController
{
    public function __construct(private CreateCalendarEventUseCase $useCase) {}

    public function __invoke(CreateCalendarEventRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}