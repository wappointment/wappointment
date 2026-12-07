<?php
declare(strict_types=1);

namespace Wappointment\Actions\Installation;

use Wappointment\Repositories\WordPressPostRepository;

class DeleteSetupPagesAction
{
    public function __construct(private WordPressPostRepository $posts) {}

    public function handle(): void
    {
        $this->posts->deleteSetupPages();
    }
}
