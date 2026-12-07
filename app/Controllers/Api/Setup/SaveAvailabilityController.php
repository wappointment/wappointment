<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\DataObjectResponse;

use Wappointment\Http\Requests\SaveAvailabilityRequestData;
use Wappointment\UseCases\Setup\SaveAvailabilityUseCase;

class SaveAvailabilityController
{
    public function __construct(private SaveAvailabilityUseCase $useCase) {}
    public function __invoke(SaveAvailabilityRequestData $request): DataObjectResponse
    {
        return $this->useCase->execute($request);
    }
}
