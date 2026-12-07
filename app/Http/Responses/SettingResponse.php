<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class SettingResponse extends DataObjectResponse
{
    public function __construct(
        public readonly string $name,
        public readonly mixed $value,
    ) {
        parent::__construct();
    }
}
