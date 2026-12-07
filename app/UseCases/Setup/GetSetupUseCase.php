<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\GetSetupAction;
use Wappointment\Http\Responses\SetupResponse;

class GetSetupUseCase
{
    public function __construct(private GetSetupAction $action) {}

    public function execute(): SetupResponse
    {
        $result = $this->action->handle();
        return new SetupResponse(
            (array) $result['setup'],
            (array) $result['users'],
            (array) $result['timezones'],
        );
    }
}
