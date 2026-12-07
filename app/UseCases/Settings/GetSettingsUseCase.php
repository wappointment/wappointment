<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\GetSettingsAction;

class GetSettingsUseCase
{
    public function __construct(private GetSettingsAction $action) {}

    public function handle(): array
    {
        return $this->action->handle();
    }
}
