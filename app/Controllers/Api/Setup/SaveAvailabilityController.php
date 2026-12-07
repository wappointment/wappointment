<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\Http\Requests\SaveAvailabilityRequestData;
use Wappointment\UseCases\Setup\SaveAvailabilityUseCase;

class SaveAvailabilityController
{
    public function __construct(private SaveAvailabilityUseCase $useCase) {}
    public function __invoke(SaveAvailabilityRequestData $request): \WP_REST_Response
    {
        try {
            return new \WP_REST_Response(['data' => $this->useCase->handle($request)]);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment setup failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not save availability. Check the server logs.'], 500);
        }
    }
}
