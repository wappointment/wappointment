<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Http\Requests\GetCalendarEventsRequestData;
use Wappointment\UseCases\Calendar\GetCalendarEventsUseCase;

class GetCalendarEventsController
{
    public function __construct(private GetCalendarEventsUseCase $useCase) {}

    public function __invoke(GetCalendarEventsRequestData $request): \WP_REST_Response
    {
        try {
            $data = $this->useCase->handle($request);
            return new \WP_REST_Response(['data' => $data]);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment calendar load failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not load calendar data. Check the server logs.'], 500);
        }
    }
}