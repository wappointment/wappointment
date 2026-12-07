<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

use Wappointment\Database\MigrationRunner;
use Wappointment\Database\WpDbConnector;

class CreateInstallationTablesAction
{
    public function handle(): void
    {
        $runner = new MigrationRunner(new WpDbConnector());
        $runner->migrate();
    }
}
