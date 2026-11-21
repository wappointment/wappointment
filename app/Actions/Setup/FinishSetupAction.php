<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Repositories\SetupRepository;

class FinishSetupAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(array $input): array
    {
        $state = $this->repository->load();
        if (($state['step'] ?? 0) === 4) {
            return $state;
        }
        if (($state['step'] ?? 0) !== 3) {
            throw new \InvalidArgumentException('Complete the preceding setup steps first.');
        }
        if ((isset($input['page_title']) && !is_string($input['page_title']))
            || (isset($input['button_title']) && !is_string($input['button_title']))) {
            throw new \InvalidArgumentException('Invalid widget data.');
        }
        foreach (['create_page', 'popup', 'close_by_cross', 'centered', 'open_calendar', 'full_width', 'week_view', 'staff_first', 'random_staff'] as $key) {
            if (array_key_exists($key, $input) && !is_bool($input[$key])) {
                throw new \InvalidArgumentException('Invalid widget data.');
            }
        }
        $pageTitle = trim($input['page_title'] ?? '');
        $buttonTitle = trim($input['button_title'] ?? '');
        $createPage = ($input['create_page'] ?? false) === true;
        if ($buttonTitle === '' || strlen($buttonTitle) > 200 || ($createPage && ($pageTitle === '' || strlen($pageTitle) > 200))) {
            throw new \InvalidArgumentException('Enter a button title and, when creating a page, a page title.');
        }
        $widget = ['create_page' => $createPage, 'page_title' => $pageTitle, 'button_title' => $buttonTitle];
        foreach (['popup', 'close_by_cross', 'centered', 'open_calendar', 'full_width', 'week_view', 'staff_first', 'random_staff'] as $key) {
            $widget[$key] = ($input[$key] ?? false) === true;
        }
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
