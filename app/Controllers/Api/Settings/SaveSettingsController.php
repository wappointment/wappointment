<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Settings;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\SaveSettingsRequestData;
use Wappointment\UseCases\Settings\SaveSettingsUseCase;

class SaveSettingsController
{
    public function __construct(
        private SaveSettingsUseCase $useCase
    ) {}

    public function __invoke(SaveSettingsRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}