<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class GetCalendarEventsRequestData extends Data
{
    public function __construct(
        public readonly string $start = '',
        public readonly string $end = '',
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        return new static(
            sanitize_text_field((string) $request->get_param('start')),
            sanitize_text_field((string) $request->get_param('end')),
        );
    }
}
