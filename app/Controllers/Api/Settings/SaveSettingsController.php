<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Settings;

use Wappointment\Http\JsonErrorResponse;
use Wappointment\Http\JsonResponse;
use Wappointment\Http\Requests\SaveSettingsRequestData;
use Wappointment\UseCases\Settings\SaveSettingsUseCase;

class SaveSettingsController
{
    public function __construct(
        private SaveSettingsUseCase $useCase
    ) {}

    public function __invoke(SaveSettingsRequestData $request): void
    {
        try {
            JsonResponse::send($this->useCase->handle($request));
        } catch (\InvalidArgumentException $exception) {
            JsonErrorResponse::send($exception->getMessage(), 400);
        } catch (\RuntimeException $exception) {
            JsonErrorResponse::send($exception->getMessage(), 500);
        }
    }
}