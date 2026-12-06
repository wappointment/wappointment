<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Installation;

use Wappointment\UseCases\Installation\ResetInstallationUseCase;

class ResetInstallationController
{
    public function __construct(private ResetInstallationUseCase $useCase) {}

    public function __invoke(): \WP_REST_Response
    {
        try {
            $this->useCase->handle();
            return new \WP_REST_Response(['success' => true]);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment installation reset failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not reset the installation. Check the server logs.'], 500);
        }
    }
}