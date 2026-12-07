<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

use Wappointment\Database\MigrationRunner;
use Wappointment\Database\WpDbConnector;
use Wappointment\Repositories\WordPressOptionRepository;
use Wappointment\Repositories\WordPressUserMetaRepository;

class DeleteInstallationDataAction
{
    public function __construct(
        private WordPressOptionRepository $options,
        private WordPressUserMetaRepository $userMeta,
    ) {}

    public function handle(): void
    {
        $runner = new MigrationRunner(new WpDbConnector());
        $runner->rollback();

        $this->options->deleteWappointmentData();
        $this->userMeta->deleteWappointmentData();
    }

}