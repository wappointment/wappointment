<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Settings;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\GetSettingRequestData;
use Wappointment\UseCases\Settings\GetSettingUseCase;

class GetSettingController
{
    public function __construct(
        private GetSettingUseCase $useCase
    ) {}

    public function __invoke(GetSettingRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}