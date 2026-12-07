<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\DataObjectResponse;

use Wappointment\UseCases\Setup\GetSetupUseCase;

class GetSetupController
{
    public function __construct(private GetSetupUseCase $useCase) {}
    public function __invoke(): DataObjectResponse
    {
        return $this->useCase->execute();
    }
}
