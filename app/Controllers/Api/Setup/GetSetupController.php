<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\UseCases\Setup\GetSetupUseCase;

class GetSetupController
{
    public function __construct(private GetSetupUseCase $useCase) {}
    public function __invoke(): \WP_REST_Response
    {
        try {
            return new \WP_REST_Response(['data' => $this->useCase->handle()]);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment setup failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not load setup. Check the server logs.'], 500);
        }
    }
}
