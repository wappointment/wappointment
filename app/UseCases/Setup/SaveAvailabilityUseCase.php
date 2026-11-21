<?php
declare(strict_types=1);

namespace Wappointment\UseCases\Setup;

use Wappointment\Actions\Setup\SaveAvailabilityAction;

class SaveAvailabilityUseCase
{
    public function __construct(private SaveAvailabilityAction $action) {}

    public function handle(array $input): array
    {
        return $this->action->handle($input);
    }
}
