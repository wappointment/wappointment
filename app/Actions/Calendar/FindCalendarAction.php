<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\CalendarRepository;
use Wappointment\Repositories\SetupRepository;

class FindCalendarAction
{
    public function __construct(
        private SetupRepository $setupRepository,
        private CalendarRepository $calendarRepository,
    ) {}

    public function handle(): int
    {
        $setup = $this->setupRepository->load();
        $calendar = $this->calendarRepository->findByWpUid((int) ($setup['availability']['user_id'] ?? 0));
        $calendarId = $calendar ? (int) $calendar['id'] : 0;
        if ($calendarId < 1) {
            throw new \RuntimeException('The setup staff calendar has not been initialized.');
        }
        return $calendarId;
    }
}
