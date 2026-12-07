<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Settings;

use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\GetSettingsRequestData;
use Wappointment\UseCases\Settings\GetSettingsUseCase;

class GetSettingsController
{
    public function __construct(
        private GetSettingsUseCase $useCase
    ) {}

    public function __invoke(GetSettingsRequestData $request): void
    {
        JsonResponse::send($this->useCase->handle());
    }
}