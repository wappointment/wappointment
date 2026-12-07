<?php
declare(strict_types=1);

namespace Wappointment\Http\Responses;

use Wappointment\Http\DataObjectResponse;

class PaginatedClientsResponse extends DataObjectResponse
{
    public function __construct(
        public readonly array $data,
        public readonly int $total,
        public readonly int $page,
        public readonly int $per_page,
        public readonly int $total_pages,
    ) {
        parent::__construct();
    }
}
