<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class SuccessResponse extends DataObjectResponse
{
    public function __construct(
        public readonly bool $success,
        public readonly ?string $message = null,
    ) {
        parent::__construct();
    }
}
