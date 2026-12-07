<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

use Wappointment\Repositories\ClientRepository;

class EnsureClientAction
{
    public function __construct(private ClientRepository $clientRepository) {}

    public function handle(string $name, string $email): int
    {
        $client = $this->clientRepository->findByEmail($email);
        if ($client) {
            $clientId = (int) $client['id'];
            $this->clientRepository->update($clientId, ['name' => $name]);
            return $clientId;
        }

        $clientId = $this->clientRepository->create([
            'email' => $email,
            'name' => $name,
            'options' => wp_json_encode([]),
            'created_at' => current_time('mysql'),
            'updated_at' => current_time('mysql'),
        ]);
        if ($clientId < 1) {
            throw new \RuntimeException('Could not create the customer.');
        }
        return $clientId;
    }
}
