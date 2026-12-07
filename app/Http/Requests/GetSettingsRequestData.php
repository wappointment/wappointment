<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class GetSettingsRequestData extends Data
{
    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        return new static();
    }
}
