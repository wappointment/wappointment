<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Calendar;

use Wappointment\Actions\Calendar\CreateCalendarEventAction;

class CreateCalendarEventController
{
    public function __construct(private CreateCalendarEventAction $action) {}

    public function __invoke(\WP_REST_Request $request): \WP_REST_Response
    {
        try {
            $input = $request->get_json_params();
            if (!is_array($input)) {
                throw new \InvalidArgumentException('Expected a JSON object.');
            }
            return new \WP_REST_Response(['data' => $this->action->handle($input)], 201);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment calendar event creation failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not create the calendar event. Check the server logs.'], 500);
        }
    }
}