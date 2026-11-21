<?php
declare(strict_types=1);

define('WAPPOINTMENT_PATH', dirname(__DIR__) . DIRECTORY_SEPARATOR);
spl_autoload_register(static function (string $class): void {
    $prefix = 'Wappointment\\';
    if (str_starts_with($class, $prefix)) {
        $path = WAPPOINTMENT_PATH . 'app/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        if (is_file($path)) {
            require $path;
        }
    }
});

(new \Wappointment\System\RoutesGenerator())->generate();
