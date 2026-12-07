<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\GetSettingAction;
use Wappointment\Http\Responses\SettingResponse;
use Wappointment\Http\Requests\GetSettingRequestData;

class GetSettingUseCase
{
    public function __construct(private GetSettingAction $action) {}

    public function execute(GetSettingRequestData $request): SettingResponse
    {
        $result = $this->action->handle($request);
        return new SettingResponse((string) $result['name'], $result['value']);
    }
}
