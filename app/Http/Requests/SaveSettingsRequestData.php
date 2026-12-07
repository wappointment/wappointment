<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class SaveSettingsRequestData extends Data
{
    public function __construct(public readonly array $settings = []) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $data = $request->get_json_params();
        if (!is_array($data) || $data === []) {
            throw new \InvalidArgumentException('Invalid settings data');
        }

        $sanitized = [];
        foreach ($data as $key => $value) {
            $sanitized[sanitize_key((string) $key)] = $value;
        }

        return new static($sanitized);
    }
}
