<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Http\Requests\FinishSetupRequestData;
use Wappointment\Repositories\SetupRepository;

class FinishSetupAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(FinishSetupRequestData $input): array
    {
        $state = $this->repository->load();
        if (($state['step'] ?? 0) === 4) {
            return $state;
        }
        if (($state['step'] ?? 0) !== 3) {
            throw new \InvalidArgumentException('Complete the preceding setup steps first.');
        }
        $pageTitle = trim($input->pageTitle);
        $buttonTitle = trim($input->buttonTitle);
        $createPage = $input->createPage;
        if ($buttonTitle === '' || strlen($buttonTitle) > 200 || ($createPage && ($pageTitle === '' || strlen($pageTitle) > 200))) {
            throw new \InvalidArgumentException('Enter a button title and, when creating a page, a page title.');
        }
        $widget = [
            'create_page' => $createPage,
            'page_title' => $pageTitle,
            'button_title' => $buttonTitle,
            'popup' => $input->popup,
            'close_by_cross' => $input->closeByCross,
            'centered' => $input->centered,
            'open_calendar' => $input->openCalendar,
            'full_width' => $input->fullWidth,
            'week_view' => $input->weekView,
            'staff_first' => $input->staffFirst,
            'random_staff' => $input->randomStaff,
        ];
        if ((!$widget['popup'] && $widget['close_by_cross']) || ($widget['staff_first'] && $widget['random_staff'])) {
            throw new \InvalidArgumentException('The selected widget options cannot be combined.');
        }
        $state['widget'] = $widget;
        $state['booking_page'] = $createPage ? $this->repository->createBookingPage($pageTitle, $buttonTitle) : 0;
        $state['step'] = 4;
        $this->repository->save($state);
        return $state;
    }
}
