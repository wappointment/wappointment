<?php
declare(strict_types=1);

namespace Wappointment\Controllers\Api\Setup;

use Wappointment\UseCases\Setup\SaveAvailabilityUseCase;

class SaveAvailabilityController
{
    public function __construct(private SaveAvailabilityUseCase $useCase) {}
    public function __invoke(\WP_REST_Request $request): \WP_REST_Response
    {
        try {
            $data = $request->get_json_params();
            if (!is_array($data)) {
                throw new \InvalidArgumentException('Expected a JSON object.');
            }
            return new \WP_REST_Response(['data' => $this->useCase->handle($data)]);
        } catch (\InvalidArgumentException $exception) {
            return new \WP_REST_Response(['message' => $exception->getMessage()], 400);
        } catch (\RuntimeException $exception) {
            error_log('Wappointment setup failed: ' . $exception->getMessage());
            return new \WP_REST_Response(['message' => 'Could not save availability. Check the server logs.'], 500);
        }
    }
}
