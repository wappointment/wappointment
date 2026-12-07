<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class SaveSettingsResponse extends DataObjectResponse
{
    public function __construct(
        public readonly bool $success,
        public readonly string $message,
    ) {
        parent::__construct();
    }
}
