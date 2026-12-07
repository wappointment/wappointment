<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class ListJobsRequestData extends Data
{
    public function __construct(
        public readonly int $page = 1,
        public readonly int $perPage = 10,
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $page = (int) $request->get_param('page_num') ?: 1;
        $perPage = (int) $request->get_param('per_page') ?: 10;

        return new static(max(1, $page), max(1, $perPage));
    }
}
