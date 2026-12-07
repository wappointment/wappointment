<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class CreateCalendarEventRequestData extends Data
{
    public function __construct(
        public readonly string $kind = '',
        public readonly string $start = '',
        public readonly string $end = '',
        public readonly bool $repeatWeekly = false,
        public readonly string $repeatUntil = '',
        public readonly string $customerName = '',
        public readonly string $customerEmail = '',
        public readonly int $locationId = 0,
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $input = $request->get_json_params();
        if (!is_array($input)) {
            throw new \InvalidArgumentException('Expected a JSON object.');
        }

        $locationId = filter_var($input['location_id'] ?? null, FILTER_VALIDATE_INT);

        return new static(
            sanitize_key((string) ($input['kind'] ?? '')),
            sanitize_text_field((string) ($input['start'] ?? '')),
            sanitize_text_field((string) ($input['end'] ?? '')),
            ($input['repeat_weekly'] ?? false) === true,
            sanitize_text_field((string) ($input['repeat_until'] ?? '')),
            sanitize_text_field((string) ($input['customer_name'] ?? '')),
            sanitize_email((string) ($input['customer_email'] ?? '')),
            $locationId === false ? 0 : (int) $locationId,
        );
    }

    public function toArray(): array
    {
        return [
            'kind' => $this->kind,
            'start' => $this->start,
            'end' => $this->end,
            'repeat_weekly' => $this->repeatWeekly,
            'repeat_until' => $this->repeatUntil,
            'customer_name' => $this->customerName,
            'customer_email' => $this->customerEmail,
            'location_id' => $this->locationId,
        ];
    }
}
