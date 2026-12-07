<?php
declare(strict_types=1);

namespace Wappointment\Actions\Settings;

use Wappointment\Http\Requests\GetSettingRequestData;
use Wappointment\System\Settings;

class GetSettingAction
{
    public function __construct(private Settings $settings) {}

    public function handle(GetSettingRequestData $request): array
    {
        return ['name' => $request->name, 'value' => $this->settings->get($request->name)];
    }
}
