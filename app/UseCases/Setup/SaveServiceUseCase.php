<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\SaveServiceAction;
use Wappointment\Http\Responses\SetupResponse;
use Wappointment\Http\Requests\SaveServiceRequestData;

class SaveServiceUseCase
{
    public function __construct(private SaveServiceAction $action) {}

    public function execute(SaveServiceRequestData $input): SetupResponse
    {
        return new SetupResponse($this->action->handle($input));
    }
}
