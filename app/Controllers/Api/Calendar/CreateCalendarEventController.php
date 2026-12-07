<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\Requests\CreateCalendarEventRequestData;
use Wappointment\UseCases\Calendar\CreateCalendarEventUseCase;

class CreateCalendarEventController
{
    public function __construct(private CreateCalendarEventUseCase $useCase) {}

    public function __invoke(CreateCalendarEventRequestData $request): \WP_REST_Response
    {
        try {
            return new \WP_REST_Response(['data' => $this->useCase->handle($request)], 201);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment calendar event creation failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not create the calendar event. Check the server logs.'], 500);
        }
    }
}