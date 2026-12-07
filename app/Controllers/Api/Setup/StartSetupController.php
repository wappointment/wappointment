<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\DataObjectResponse;

use Wappointment\UseCases\Setup\StartSetupUseCase;

class StartSetupController
{
    public function __construct(private StartSetupUseCase $useCase) {}
    public function __invoke(): DataObjectResponse
    {
        return $this->useCase->execute();
    }
}
