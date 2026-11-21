<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\GetSetupAction;

class GetSetupUseCase
{
    public function __construct(private GetSetupAction $action) {}

    public function handle(): array
    {
        return $this->action->handle();
    }
}
