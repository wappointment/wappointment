<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\GetSettingsAction;
use Wappointment\Http\Responses\SettingsResponse;

class GetSettingsUseCase
{
    public function __construct(private GetSettingsAction $action) {}

    public function execute(): SettingsResponse
    {
        $result = $this->action->handle();
        return new SettingsResponse((array) $result['settings']);
    }
}
