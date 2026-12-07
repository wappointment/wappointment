<?php
declare(strict_types=1);

namespace Wappointment\Actions\Settings;

use Wappointment\Http\Requests\SaveSettingsRequestData;
use Wappointment\System\Settings;

class SaveSettingsAction
{
    public function __construct(private Settings $settings) {}

    public function handle(SaveSettingsRequestData $request): array
    {
        if (!$this->settings->setMultiple($request->settings)) {
            throw new \RuntimeException('Failed to save settings');
        }

        return ['success' => true, 'message' => 'Settings saved successfully'];
    }
}
