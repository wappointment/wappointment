<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

use Wappointment\Database\WpDbConnector;
use Wappointment\Models\WordPressPost;

class WordPressPostRepository extends BaseRepository
{
    public function __construct(WpDbConnector $db, WordPressPost $model)
    {
        parent::__construct($db, $model);
    }

    public function deleteSetupPages(): void
    {
        $pages = get_posts([
            'post_type' => 'page',
            'post_status' => ['publish', 'draft', 'pending', 'private'],
            'numberposts' => -1,
            'meta_key' => '_wappointment_v3_setup_page',
            'meta_value' => '1',
            'fields' => 'ids',
        ]);

        foreach ($pages as $pageId) {
            wp_delete_post((int) $pageId, true);
        }
    }
}
