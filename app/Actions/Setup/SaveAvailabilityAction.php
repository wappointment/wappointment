<?php
declare(strict_types=1);

namespace Wappointment\Actions\Setup;

use Wappointment\Repositories\SetupRepository;

class SaveAvailabilityAction
{
    public function __construct(private SetupRepository $repository) {}

    public function handle(array $input): array
    {
        $state = $this->repository->load();
        if (empty($state['step']) || $state['step'] >= 4) {
            throw new \InvalidArgumentException('Start setup before saving availability.');
        }
        foreach (['name', 'timezone', 'avatar', 'new_email'] as $field) {
            if (isset($input[$field]) && !is_string($input[$field])) {
                throw new \InvalidArgumentException('Invalid availability data.');
            }
        }
        $name = trim($input['name'] ?? '');
        $timezone = $input['timezone'] ?? '';
        $horizon = filter_var($input['horizon'] ?? null, FILTER_VALIDATE_INT);
        $avatar = trim($input['avatar'] ?? '');
        if ($name === '' || strlen($name) > 200 || !in_array($timezone, timezone_identifiers_list(), true)
            || $horizon === false || $horizon < 1 || $horizon > 3650
            || ($avatar !== '' && !wp_http_validate_url($avatar))) {
            throw new \InvalidArgumentException('Enter a staff name, valid timezone, avatar URL and booking horizon.');
        }
        $days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
        $schedule = $input['schedule'] ?? null;
        if (!is_array($schedule) || array_diff($days, array_keys($schedule)) || array_diff(array_keys($schedule), $days)) {
            throw new \InvalidArgumentException('Provide a schedule for each day.');
        }
        foreach ($days as $day) {
            if (!is_array($schedule[$day]) || !array_is_list($schedule[$day])) {
                throw new \InvalidArgumentException('Invalid schedule.');
            }
            foreach ($schedule[$day] as $range) {
                if (!is_array($range) || !isset($range['start'], $range['end'])
                    || !is_string($range['start']) || !is_string($range['end'])) {
                    throw new \InvalidArgumentException('Invalid schedule.');
                }
            }
            $previous = '';
            usort($schedule[$day], static fn($a, $b) => strcmp((string) ($a['start'] ?? ''), (string) ($b['start'] ?? '')));
            foreach ($schedule[$day] as $range) {
                $start = $range['start'] ?? '';
                $end = $range['end'] ?? '';
                $validStart = is_string($start) && preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $start);
                $validEnd = is_string($end) && (preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $end) || $end === '24:00');
                if (!is_string($start) || !is_string($end)
                    || !$validStart || !$validEnd
                    || $start >= $end || ($previous !== '' && $start < $previous)) {
                    throw new \InvalidArgumentException('Schedule times must be valid, ordered and non-overlapping.');
                }
                $previous = $end;
            }
        }
        $userId = filter_var($input['user_id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId < 0) {
            throw new \InvalidArgumentException('Select a valid WordPress account.');
        }
        if ($userId === 0) {
            $userId = $this->repository->createUser(trim($input['new_email'] ?? ''));
        } elseif (!$this->repository->userExists($userId)) {
            throw new \InvalidArgumentException('Select an existing WordPress account.');
        }
        $state['availability'] = compact('name', 'timezone', 'horizon', 'avatar', 'schedule') + ['user_id' => $userId];
        $state['step'] = max(2, (int) $state['step']);
        $this->repository->save($state);
        return $state;
    }
}
