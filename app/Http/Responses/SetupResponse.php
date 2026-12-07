<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class SetupResponse extends DataObjectResponse
{
    public function __construct(
        public readonly array $setup,
        public readonly array $users = [],
        public readonly array $timezones = [],
    ) {
        parent::__construct();
    }
}
