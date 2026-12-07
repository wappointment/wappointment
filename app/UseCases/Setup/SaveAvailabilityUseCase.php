<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\SaveAvailabilityAction;
use Wappointment\Http\Requests\SaveAvailabilityRequestData;

class SaveAvailabilityUseCase
{
    public function __construct(private SaveAvailabilityAction $action) {}

    public function handle(SaveAvailabilityRequestData $input): array
    {
        return $this->action->handle($input);
    }
}
