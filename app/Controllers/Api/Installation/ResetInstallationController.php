<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Installation;

use Wappointment\Http\DataObjectResponse;
use Wappointment\UseCases\Installation\ResetInstallationUseCase;

class ResetInstallationController
{
    public function __construct(private ResetInstallationUseCase $useCase) {}

    public function __invoke(): DataObjectResponse
    {
        return $this->useCase->execute();
    }
}