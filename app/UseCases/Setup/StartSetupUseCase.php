<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Installation\CreateInstallationTablesAction;
use Wappointment\Actions\Setup\StartSetupAction;

class StartSetupUseCase
{
    public function __construct(
        private StartSetupAction $action,
        private CreateInstallationTablesAction $createTablesAction
    ) {}

    public function handle(): array
    {
        $this->createTablesAction->handle();
        return $this->action->handle();
    }
}
