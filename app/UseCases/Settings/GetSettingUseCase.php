<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\GetSettingAction;
use Wappointment\Http\Requests\GetSettingRequestData;

class GetSettingUseCase
{
    public function __construct(private GetSettingAction $action) {}

    public function handle(GetSettingRequestData $request): array
    {
        return $this->action->handle($request);
    }
}
