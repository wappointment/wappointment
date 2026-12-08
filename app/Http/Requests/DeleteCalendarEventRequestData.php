<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class DeleteCalendarEventRequestData extends Data
{
    public function __construct(public readonly string $eventId = '') {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $eventId = sanitize_text_field((string) ($request->get_url_params()['event_id'] ?? ''));
        if ($eventId === '') {
            throw new \InvalidArgumentException('A calendar event is required.');
        }
        return new static($eventId);
    }
}