<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class GetSettingRequestData extends Data
{
    public function __construct(public readonly string $name = '') {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $name = sanitize_key((string) $request->get_param('name'));
        if ($name === '') {
            throw new \InvalidArgumentException('Setting name is required');
        }

        return new static($name);
    }
}
