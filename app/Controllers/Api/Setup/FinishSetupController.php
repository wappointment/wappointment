<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\FinishSetupRequestData;
use Wappointment\UseCases\Setup\FinishSetupUseCase;

class FinishSetupController
{
    public function __construct(private FinishSetupUseCase $useCase) {}
    public function __invoke(FinishSetupRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}
