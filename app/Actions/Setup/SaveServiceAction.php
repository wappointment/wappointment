<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Repositories\SetupRepository;

class SaveServiceAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(array $input): array
    {
        $state = $this->repository->load();
        if (($state['step'] ?? 0) < 2 || $state['step'] >= 4) {
            throw new \InvalidArgumentException('Save availability before configuring a service.');
        }
        foreach (['name', 'provider', 'address', 'countries'] as $field) {
            if (isset($input[$field]) && !is_string($input[$field])) {
                throw new \InvalidArgumentException('Invalid service data.');
            }
        }
        foreach (['video', 'address_enabled', 'phone', 'require_phone'] as $field) {
            if (array_key_exists($field, $input) && !is_bool($input[$field])) {
                throw new \InvalidArgumentException('Invalid service data.');
            }
        }
        $name = trim($input['name'] ?? '');
        $duration = filter_var($input['duration'] ?? null, FILTER_VALIDATE_INT);
        $video = ($input['video'] ?? false) === true;
        $addressEnabled = ($input['address_enabled'] ?? false) === true;
        $phone = ($input['phone'] ?? false) === true;
        $provider = trim($input['provider'] ?? '');
        $address = trim($input['address'] ?? '');
        $countries = trim($input['countries'] ?? '');
        if ($name === '' || strlen($name) > 200 || $duration === false || $duration < 1 || $duration > 1440
            || (!$video && !$addressEnabled && !$phone)
            || ($video && !in_array($provider, ['zoom', 'google_meet', 'jitsi', 'skype'], true))
            || ($addressEnabled && $address === '')
            || ($phone && !preg_match('/^[A-Za-z]{2}(?:\s*,\s*[A-Za-z]{2})*$/', $countries))) {
            throw new \InvalidArgumentException('Enter a service name, duration and valid details for each selected delivery type.');
        }
        $state['service'] = [
            'name' => $name, 'duration' => $duration, 'video' => $video, 'provider' => $provider,
            'address_enabled' => $addressEnabled, 'address' => $address, 'phone' => $phone,
            'countries' => $countries, 'require_phone' => ($input['require_phone'] ?? false) === true,
        ];
        $state['step'] = 3;
        $this->repository->save($state);
        return $state;
    }
}
