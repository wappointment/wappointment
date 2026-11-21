<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Repositories\SetupRepository;

class GetSetupAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(): array
    {
        $state = $this->repository->load();
        return [
            'setup' => $state ?: $this->repository->defaults(),
            'users' => $this->repository->users(),
            'timezones' => timezone_identifiers_list(),
        ];
    }
}
