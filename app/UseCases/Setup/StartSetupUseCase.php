<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\StartSetupAction;

class StartSetupUseCase
{
    public function __construct(private StartSetupAction $action) {}

    public function handle(): array
    {
        return $this->action->handle();
    }
}
