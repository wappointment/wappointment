<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\WordPressUserMeta;

class WordPressUserMetaRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, WordPressUserMeta $model)
    {
        parent::__construct($db, $model);
    }

    public function deleteWappointmentData(): void
    {
        $prefix = $this->db->getPrefix();
        $this->deleteMatchingPrefix([
            'wappointment_',
            $prefix . 'wappointment_',
        ]);
    }

    public function deleteMatchingPrefix(array $prefixes): void
    {
        $patterns = array_map(fn(string $prefix) => $this->db->escapeLike($prefix) . '%', $prefixes);
        $conditions = implode(' OR ', array_fill(0, count($patterns), 'meta_key LIKE %s'));
        $query = $this->db->prepare("DELETE FROM {$this->table} WHERE {$conditions}", $patterns);
        $this->db->query($query);
    }
}
