<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class SaveAvailabilityRequestData extends Data
{
    public function __construct(
        public readonly string $name = '',
        public readonly int $userId = 0,
        public readonly string $newEmail = '',
        public readonly string $timezone = '',
        public readonly int $horizon = 0,
        public readonly string $avatar = '',
        public readonly array $schedule = [],
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $input = $request->get_json_params();
        if (!is_array($input)) {
            throw new \InvalidArgumentException('Expected a JSON object.');
        }

        $horizon = filter_var($input['horizon'] ?? null, FILTER_VALIDATE_INT);
        $userId = filter_var($input['user_id'] ?? null, FILTER_VALIDATE_INT);

        return new static(
            sanitize_text_field((string) ($input['name'] ?? '')),
            $userId === false ? -1 : (int) $userId,
            sanitize_email((string) ($input['new_email'] ?? '')),
            sanitize_text_field((string) ($input['timezone'] ?? '')),
            $horizon === false ? -1 : (int) $horizon,
            esc_url_raw((string) ($input['avatar'] ?? '')),
            is_array($input['schedule'] ?? null) ? $input['schedule'] : [],
        );
    }
}
