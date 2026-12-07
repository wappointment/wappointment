<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Http\Requests\SaveServiceRequestData;
use Wappointment\Repositories\SetupRepository;

class SaveServiceAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(SaveServiceRequestData $input): array
    {
        $state = $this->repository->load();
        if (($state['step'] ?? 0) < 2 || $state['step'] >= 4) {
            throw new \InvalidArgumentException('Save availability before configuring a service.');
        }
        $name = trim($input->name);
        $duration = $input->duration;
        $video = $input->video;
        $addressEnabled = $input->addressEnabled;
        $phone = $input->phone;
        $provider = trim($input->provider);
        $address = trim($input->address);
        $countries = trim($input->countries);
        if ($name === '' || strlen($name) > 200 || $duration < 1 || $duration > 1440
            || (!$video && !$addressEnabled && !$phone)
            || ($video && !in_array($provider, ['zoom', 'google_meet', 'jitsi', 'skype'], true))
            || ($addressEnabled && $address === '')
            || ($phone && !preg_match('/^[A-Za-z]{2}(?:\s*,\s*[A-Za-z]{2})*$/', $countries))) {
            throw new \InvalidArgumentException('Enter a service name, duration and valid details for each selected delivery type.');
        }
        $state['service'] = [
            'name' => $name, 'duration' => $duration, 'video' => $video, 'provider' => $provider,
            'address_enabled' => $addressEnabled, 'address' => $address, 'phone' => $phone,
            'countries' => $countries, 'require_phone' => $input->requirePhone,
        ];
        $state['step'] = 3;
        $this->repository->save($state);
        return $state;
    }
}
