<?php
declare(strict_types=1);

namespace Wappointment\System;

use Wappointment\Actions\Installation\CreateInstallationTablesAction;
use Wappointment\Actions\Installation\BootstrapCalendarResourcesAction;
use Wappointment\Routes\AdminMenu;
use Wappointment\Routes\RestApi;
use Wappointment\Database\WpDbConnector;
use Wappointment\Repositories\SetupRepository;

/**
 * Main plugin initialization class
 */
class Init
{
    public function __construct()
    {
        $this->bootContainer();
        $this->registerHooks();
    }

    /**
     * Bootstrap dependency injection container
     */
    private function bootContainer(): void
    {
        $container = Container::getInstance();
        
        // Register WpDbConnector as singleton
        $container->singleton(WpDbConnector::class, function() {
            return new WpDbConnector();
        });
        
        // Register Settings as singleton
        $container->singleton(Settings::class, function() {
            return new Settings();
        });
    }

    /**
     * Register WordPress hooks
     */
    private function registerHooks(): void
    {
        add_action('admin_menu', [$this, 'registerAdminMenu']);
        add_action('rest_api_init', [$this, 'registerRestApi']);
        add_action('init', [$this, 'registerShortcodes']);
        add_action('init', [$this, 'ensureInstallationTables']);
        add_action('admin_init', [$this, 'generateRoutes']);
    }

    /**
     * Register admin menu pages
     */
    public function registerAdminMenu(): void
    {
        $menu = new AdminMenu();
        $menu->register();
    }

    /**
     * Register REST API routes
     */
    public function registerRestApi(): void
    {
        $container = Container::getInstance();
        $api = $container->make(RestApi::class);
        $api->register();
    }

    /**
     * Register shortcodes
     */
    public function registerShortcodes(): void
    {
        $shortcodes = new Shortcodes();
        $shortcodes->register();
    }

    public function ensureInstallationTables(): void
    {
        if (!(new SetupRepository())->isComplete()) {
            return;
        }

        try {
            (new CreateInstallationTablesAction())->handle();
            Container::getInstance()->make(BootstrapCalendarResourcesAction::class)->handle();
        } catch (\RuntimeException $exception) {
            error_log('Wappointment database setup failed: ' . $exception->getMessage());
        }
    }

    /**
     * Generate JavaScript routes file
     */
    public function generateRoutes(): void
    {
        // Only generate in development or when routes change
        $routesFile = WAPPOINTMENT_PATH . 'resources/js-react/config/routes.js';
        $apiFile = WAPPOINTMENT_PATH . 'app/Routes/api.php';
        
        if (!file_exists($routesFile) || filemtime($apiFile) > filemtime($routesFile)) {
            $generator = new RoutesGenerator();
            $generator->generate();
        }
    }
}
