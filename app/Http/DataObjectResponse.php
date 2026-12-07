<?php
declare(strict_types=1);

namespace Wappointment\Http;

use Wappointment\System\Data;

abstract class DataObjectResponse extends Data
{
    private readonly int $status;

    protected function __construct(int $status = 200)
    {
        $this->status = $status;
    }

    public function getStatus(): int
    {
        return $this->status;
    }
}
