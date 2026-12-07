<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\SaveServiceAction;
use Wappointment\Http\Requests\SaveServiceRequestData;

class SaveServiceUseCase
{
    public function __construct(private SaveServiceAction $action) {}

    public function handle(SaveServiceRequestData $input): array
    {
        return $this->action->handle($input);
    }
}
