<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\SaveSettingsAction;
use Wappointment\Http\Responses\SaveSettingsResponse;
use Wappointment\Http\Requests\SaveSettingsRequestData;

class SaveSettingsUseCase
{
    public function __construct(private SaveSettingsAction $action) {}

    public function execute(SaveSettingsRequestData $request): SaveSettingsResponse
    {
        $result = $this->action->handle($request);
        return new SaveSettingsResponse((bool) $result['success'], (string) $result['message']);
    }
}
