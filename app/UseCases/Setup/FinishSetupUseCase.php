<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\FinishSetupAction;
use Wappointment\Http\Responses\SetupResponse;
use Wappointment\Http\Requests\FinishSetupRequestData;

class FinishSetupUseCase
{
    public function __construct(private FinishSetupAction $action) {}

    public function execute(FinishSetupRequestData $input): SetupResponse
    {
        return new SetupResponse($this->action->handle($input));
    }
}
