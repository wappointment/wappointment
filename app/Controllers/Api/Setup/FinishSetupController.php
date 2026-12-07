<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\Requests\FinishSetupRequestData;
use Wappointment\UseCases\Setup\FinishSetupUseCase;

class FinishSetupController
{
    public function __construct(private FinishSetupUseCase $useCase) {}
    public function __invoke(FinishSetupRequestData $request): \WP_REST_Response
    {
        try {
            return new \WP_REST_Response(['data' => $this->useCase->handle($request)]);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment setup failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not finish setup. Check the server logs.'], 500);
        }
    }
}
