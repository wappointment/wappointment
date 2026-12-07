<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Installation\CreateInstallationTablesAction;
use Wappointment\Actions\Setup\StartSetupAction;
use Wappointment\Http\Responses\SetupResponse;

class StartSetupUseCase
{
    public function __construct(
        private StartSetupAction $action,
        private CreateInstallationTablesAction $createTablesAction
    ) {}

    public function execute(): SetupResponse
    {
        $this->createTablesAction->handle();
        return new SetupResponse($this->action->handle());
    }
}
