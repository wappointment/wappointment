<?php
declare(strict_types=1);

namespace Wappointment\Routes;

use Wappointment\Actions\Routes\GetRoutesForJsAction;
use Wappointment\Actions\Routes\RegisterRestRoutesAction;
use Wappointment\Actions\Routes\SetCacheHeadersAction;

/**
 * REST API routes configuration
 */
class RestApi
{
    private string $namespace = 'wappointment/v1';
    private array $routes = [];

    public function __construct(
        private GetRoutesForJsAction $getRoutesForJsAction,
        private RegisterRestRoutesAction $registerRestRoutesAction,
        private SetCacheHeadersAction $setCacheHeadersAction
    ) {
        // Load routes from configuration file
        $this->loadRoutes();
        
        // Add filter to handle cache headers
        add_filter('rest_post_dispatch', [$this, 'setCacheHeaders'], 10, 3);
    }

    /**
     * Load routes from configuration file
     */
    private function loadRoutes(): void
    {
        $routesConfig = require __DIR__ . '/api.php';
        
        foreach ($routesConfig as $route) {
            $normalized = self::normalizeRoute($route);
            
            $this->routes[] = [
                'name' => $route['name'] ?? null,
                'method' => $normalized['method'],
                'path' => $normalized['path'],
                'controller' => $route['controller'],
                'cacheable' => $route['cacheable'] ?? true,
                'permission_callback' => $route['permission_callback'] ?? function() {
                    return current_user_can('manage_options');
                },
                'original_method' => $route['method'] ?? 'GET',
                'original_path' => $route['path'],
            ];
        }
    }

    public static function normalizeRoute(array $route): array
    {
        $method = $route['method'] ?? 'GET';
        $path = $route['path'];
        if (in_array(strtoupper($method), ['DELETE', 'PUT', 'PATCH'], true)) {
            $suffix = '/' . strtolower($method);
            if (!str_ends_with($path, $suffix)) {
                $path .= $suffix;
            }
            $method = 'POST';
        }
        return ['name' => $route['name'] ?? null, 'method' => $method, 'path' => $path];
    }

    /**
     * Get all routes for JavaScript
     */
    public function getRoutesForJs(): array
    {
        return $this->getRoutesForJsAction->handle($this->routes);
    }

    /**
     * Register all REST API routes
     */
    public function register(): void
    {
        $this->registerRestRoutesAction->handle($this->namespace, $this->routes);
    }

    /**
     * Set cache headers based on route configuration
     */
    public function setCacheHeaders(\WP_REST_Response $response, \WP_REST_Server $server, \WP_REST_Request $request): \WP_REST_Response
    {
        return $this->setCacheHeadersAction->handle($response, $request, $this->namespace, $this->routes);
    }
}
