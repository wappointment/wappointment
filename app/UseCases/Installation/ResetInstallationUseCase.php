<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Installation;

use Wappointment\Actions\Installation\ClearScheduledEventsAction;
use Wappointment\Actions\Installation\DeleteInstallationDataAction;
use Wappointment\Actions\Installation\DeleteSetupPagesAction;
use Wappointment\Actions\Installation\RemoveStaffRoleAction;

class ResetInstallationUseCase
{
    public function __construct(
        private ClearScheduledEventsAction $clearScheduledEvents,
        private RemoveStaffRoleAction $removeStaffRole,
        private DeleteSetupPagesAction $deleteSetupPages,
        private DeleteInstallationDataAction $deleteInstallationData
    ) {}

    public function handle(): void
    {
        $this->clearScheduledEvents->handle();
        $this->removeStaffRole->handle();
        $this->deleteSetupPages->handle();
        $this->deleteInstallationData->handle();
    }
}