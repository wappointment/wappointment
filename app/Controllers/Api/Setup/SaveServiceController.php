<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\SaveServiceRequestData;
use Wappointment\UseCases\Setup\SaveServiceUseCase;

class SaveServiceController
{
    public function __construct(private SaveServiceUseCase $useCase) {}
    public function __invoke(SaveServiceRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}
