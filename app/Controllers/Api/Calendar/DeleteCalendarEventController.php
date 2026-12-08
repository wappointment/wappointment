<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\DataObjectResponse;
use Wappointment\Http\Requests\DeleteCalendarEventRequestData;
use Wappointment\UseCases\Calendar\DeleteCalendarEventUseCase;

class DeleteCalendarEventController
{
    public function __construct(private DeleteCalendarEventUseCase $useCase) {}

    public function __invoke(DeleteCalendarEventRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}