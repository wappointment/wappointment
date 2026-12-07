<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Settings;

use Wappointment\Http\JsonErrorResponse;
use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\GetSettingRequestData;
use Wappointment\UseCases\Settings\GetSettingUseCase;

class GetSettingController
{
    public function __construct(
        private GetSettingUseCase $useCase
    ) {}

    public function __invoke(GetSettingRequestData $request): void
    {
        try {
            JsonResponse::send($this->useCase->handle($request));
        } catch (\InvalidArgumentException $exception) {
            JsonErrorResponse::send($exception->getMessage(), 400);
        }
    }
}