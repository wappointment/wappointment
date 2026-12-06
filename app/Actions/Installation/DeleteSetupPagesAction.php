<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

class DeleteSetupPagesAction
{
    public function handle(): void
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