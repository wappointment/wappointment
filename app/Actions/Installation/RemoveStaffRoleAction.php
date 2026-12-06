<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class RemoveStaffRoleAction
{
    public function handle(): void
    {
        foreach (get_users(['role' => 'wappointment_staff', 'fields' => 'ID']) as $userId) {
            (new \WP_User((int) $userId))->remove_role('wappointment_staff');
        }

        remove_role('wappointment_staff');
    }
}