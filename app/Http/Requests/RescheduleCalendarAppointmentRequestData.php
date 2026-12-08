<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class RescheduleCalendarAppointmentRequestData extends Data
{
    public function __construct(
        public readonly string $eventId = '',
        public readonly string $start = '',
        public readonly string $end = '',
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $eventId = sanitize_text_field((string) ($request->get_url_params()['event_id'] ?? ''));
        $input = $request->get_json_params();
        if ($eventId === '' || !is_array($input)) {
            throw new \InvalidArgumentException('An appointment and valid time range are required.');
        }

        return new static(
            $eventId,
            sanitize_text_field((string) ($input['start'] ?? '')),
            sanitize_text_field((string) ($input['end'] ?? '')),
        );
    }
}