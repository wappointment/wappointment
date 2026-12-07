<?php
declare(strict_types=1);

namespace Wappointment\Http\Requests;

use Wappointment\System\Data;

class FinishSetupRequestData extends Data
{
    public function __construct(
        public readonly bool $createPage = false,
        public readonly string $pageTitle = '',
        public readonly string $buttonTitle = '',
        public readonly bool $popup = false,
        public readonly bool $closeByCross = false,
        public readonly bool $centered = false,
        public readonly bool $openCalendar = false,
        public readonly bool $fullWidth = false,
        public readonly bool $weekView = false,
        public readonly bool $staffFirst = false,
        public readonly bool $randomStaff = false,
    ) {}

    public static function fromWpRequest(\WP_REST_Request $request): static
    {
        $input = $request->get_json_params();
        if (!is_array($input)) {
            throw new \InvalidArgumentException('Expected a JSON object.');
        }

        return new static(
            ($input['create_page'] ?? false) === true,
            sanitize_text_field((string) ($input['page_title'] ?? '')),
            sanitize_text_field((string) ($input['button_title'] ?? '')),
            ($input['popup'] ?? false) === true,
            ($input['close_by_cross'] ?? false) === true,
            ($input['centered'] ?? false) === true,
            ($input['open_calendar'] ?? false) === true,
            ($input['full_width'] ?? false) === true,
            ($input['week_view'] ?? false) === true,
            ($input['staff_first'] ?? false) === true,
            ($input['random_staff'] ?? false) === true,
        );
    }
}
