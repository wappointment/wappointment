<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class SaveServiceRequestData extends Data
{
    public function __construct(
        public readonly string $name = '',
        public readonly int $duration = 0,
        public readonly bool $video = false,
        public readonly string $provider = '',
        public readonly bool $addressEnabled = false,
        public readonly string $address = '',
        public readonly bool $phone = false,
        public readonly string $countries = '',
        public readonly bool $requirePhone = false,
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $input = $request->get_json_params();
        if (!is_array($input)) {
            throw new \InvalidArgumentException('Expected a JSON object.');
        }

        $duration = filter_var($input['duration'] ?? null, FILTER_VALIDATE_INT);

        return new static(
            sanitize_text_field((string) ($input['name'] ?? '')),
            $duration === false ? -1 : (int) $duration,
            ($input['video'] ?? false) === true,
            sanitize_text_field((string) ($input['provider'] ?? '')),
            ($input['address_enabled'] ?? false) === true,
            sanitize_text_field((string) ($input['address'] ?? '')),
            ($input['phone'] ?? false) === true,
            sanitize_text_field((string) ($input['countries'] ?? '')),
            ($input['require_phone'] ?? false) === true,
        );
    }
}
