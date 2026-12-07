<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\WordPressOption;

class WordPressOptionRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, WordPressOption $model)
    {
        parent::__construct($db, $model);
    }

    public function deleteWappointmentData(): void
    {
        $prefix = $this->db->getPrefix();
        $this->deleteMatchingPrefix([
            'wappointment_',
            '_transient_wappointment_',
            '_transient_timeout_wappointment_',
            '_site_transient_wappointment_',
            '_site_transient_timeout_wappointment_',
            $prefix . 'wappointment_',
        ]);
    }

    public function deleteMatchingPrefix(array $prefixes): void
    {
        $patterns = array_map(fn(string $prefix) => $this->db->escapeLike($prefix) . '%', $prefixes);
        $conditions = implode(' OR ', array_fill(0, count($patterns), 'option_name LIKE %s'));
        $query = $this->db->prepare("DELETE FROM {$this->table} WHERE {$conditions}", $patterns);
        $this->db->query($query);
    }
}
