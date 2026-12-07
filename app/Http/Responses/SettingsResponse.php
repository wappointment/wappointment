<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class SettingsResponse extends DataObjectResponse
{
    public function __construct(public readonly array $settings) {
        parent::__construct();
    }
}
