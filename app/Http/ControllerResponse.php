<?php
declare(strict_types=1);

namespace Wappointment\Http;

use Wappointment\System\Data;

class ControllerResponse
{
    public function __construct(
        public readonly mixed $data = null,
        public readonly int $status = 200,
    ) {}

    public static function success(mixed $data = null, int $status = 200): self
    {
        return new self($data, $status);
    }

    public function toArray(): array
    {
        $data = $this->data;
        if ($data instanceof Data) {
            $data = $data->toArray();
        }
        if (!is_array($data) && $data !== null) {
            $data = (array) $data;
        }

        return $data === null ? [] : $data;
    }
}
