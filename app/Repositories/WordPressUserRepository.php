<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\WordPressUser;

class WordPressUserRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, WordPressUser $model)
    {
        parent::__construct($db, $model);
    }

    public function removeStaffRole(): void
    {
        foreach (get_users(['role' => 'wappointment_staff', 'fields' => 'ID']) as $userId) {
            (new \WP_User((int) $userId))->remove_role('wappointment_staff');
        }
        remove_role('wappointment_staff');
    }
}
