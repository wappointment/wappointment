<?php
declare(strict_types=1);

namespace Wappointment\Actions\Routes;

use Wappointment\Http\ControllerResponse;
use Wappointment\Http\DataObjectResponse;
use Wappointment\System\Container;
use Wappointment\System\Data;

/**
 * Register REST API routes with WordPress
 */
class RegisterRestRoutesAction
{
    public function __construct(
        private Container $container
    ) {}

    public function handle(string $namespace, array $routes): void
    {
        foreach ($routes as $route) {
            register_rest_route(
                $namespace,
                $route['path'],
                [
                    'methods' => $route['method'],
                    'callback' => function(\WP_REST_Request $request) use ($route) {
                        try {
                            $controller = $this->container->make($route['controller']);
                        
                        // Get method parameters
                        $reflection = new \ReflectionMethod($controller, '__invoke');
                        $params = $reflection->getParameters();
                        
                        $args = [];
                        foreach ($params as $param) {
                            $type = $param->getType();
                            if ($type && !$type->isBuiltin()) {
                                $className = $type->getName();
                                
                                // Special handling for WP_REST_Request
                                if ($className === 'WP_REST_Request') {
                                    $args[] = $request;
                                    continue;
                                }
                                
                                // Check if class has a static 'fromWpRequest' method
                                if (method_exists($className, 'fromWpRequest')) {
                                    $args[] = $className::fromWpRequest($request);
                                } elseif (method_exists($className, 'from')) {
                                    $args[] = $className::from($request);
                                } else {
                                    // Resolve from container with request parameter
                                    $args[] = $this->container->make($className, ['request' => $request]);
                                }
                            }
                        }
                        
                            $result = $controller(...$args);

                            if ($result instanceof DataObjectResponse) {
                                return new \WP_REST_Response(
                                    ['success' => true, 'data' => $result->toArray()],
                                    $result->getStatus(),
                                );
                            }
                            if ($result instanceof ControllerResponse) {
                                return new \WP_REST_Response(
                                    ['success' => true, 'data' => $result->toArray()],
                                    $result->status,
                                );
                            }
                            if ($result instanceof Data) {
                                $result = $result->toArray();
                            }
                            if (is_array($result)) {
                                return new \WP_REST_Response(['success' => true, 'data' => $result]);
                            }

                            return new \WP_REST_Response(['success' => true, 'data' => $result]);
                        } catch (\InvalidArgumentException $exception) {
                            return new \WP_REST_Response([
                                'success' => false,
                                'message' => $exception->getMessage(),
                            ], 400);
                        } catch (\RuntimeException $exception) {
                            $status = $exception->getCode() >= 400 && $exception->getCode() < 600
                                ? $exception->getCode()
                                : 500;
                            if ($status >= 500) {
                                error_log('Wappointment REST request failed: ' . $exception->getMessage());
                            }
                            return new \WP_REST_Response([
                                'success' => false,
                                'message' => $exception->getMessage(),
                            ], $status);
                        }
                    },
                    'permission_callback' => $route['permission_callback']
                ]
            );
        }
    }
}
