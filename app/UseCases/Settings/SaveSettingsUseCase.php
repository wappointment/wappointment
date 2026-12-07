<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Settings;

use Wappointment\Actions\Settings\SaveSettingsAction;
use Wappointment\Http\Requests\SaveSettingsRequestData;

class SaveSettingsUseCase
{
    public function __construct(private SaveSettingsAction $action) {}

    public function handle(SaveSettingsRequestData $request): array
    {
        return $this->action->handle($request);
    }
}
