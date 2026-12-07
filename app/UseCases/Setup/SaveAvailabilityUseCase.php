<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\SaveAvailabilityAction;
use Wappointment\Http\Responses\SetupResponse;
use Wappointment\Http\Requests\SaveAvailabilityRequestData;

class SaveAvailabilityUseCase
{
    public function __construct(private SaveAvailabilityAction $action) {}

    public function execute(SaveAvailabilityRequestData $input): SetupResponse
    {
        return new SetupResponse($this->action->handle($input));
    }
}
