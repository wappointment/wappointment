<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Repositories\SetupRepository;

class StartSetupAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(): array
    {
        $state = $this->repository->load() ?: $this->repository->defaults();
        if ((int) $state['step'] === 0) {
            $state['step'] = 1;
            $this->repository->save($state);
        }
        return $state;
    }
}
