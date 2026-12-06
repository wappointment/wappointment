<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Actions\Calendar\GetCalendarDataAction;

class GetCalendarEventsController
{
    public function __construct(private GetCalendarDataAction $action) {}

    public function __invoke(\WP_REST_Request $request): \WP_REST_Response
    {
        try {
            $data = $this->action->handle(
                (string) $request->get_param('start'),
                (string) $request->get_param('end')
            );
            return new \WP_REST_Response(['data' => $data]);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment calendar load failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not load calendar data. Check the server logs.'], 500);
        }
    }
}