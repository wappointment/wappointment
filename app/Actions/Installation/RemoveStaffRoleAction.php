<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

use Wappointment\Repositories\WordPressUserRepository;

class RemoveStaffRoleAction
{
    public function __construct(private WordPressUserRepository $users) {}

    public function handle(): void
    {
        $this->users->removeStaffRole();
    }
}
