<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;
use Wappointment\Actions\Calendar\DeleteCalendarEventAction;
use Wappointment\Actions\Calendar\FindCalendarAction;
use Wappointment\Actions\Calendar\GetRecurringAvailabilityAction;
use Wappointment\Actions\Calendar\ParseCalendarDateRangeAction;
use Wappointment\Actions\Calendar\ParseCalendarDateTimeAction;
use Wappointment\Actions\Calendar\RescheduleCalendarAppointmentAction;
use Wappointment\Repositories\AppointmentRepository;
use Wappointment\Repositories\SetupRepository;
use Wappointment\Repositories\StatusRepository;

require_once __DIR__ . '/../../app/Models/BaseModel.php';
require_once __DIR__ . '/../../app/Database/WpDbConnector.php';
require_once __DIR__ . '/../../app/Repositories/BaseRepository.php';
require_once __DIR__ . '/../../app/Repositories/SetupRepository.php';
require_once __DIR__ . '/../../app/Repositories/AppointmentRepository.php';
require_once __DIR__ . '/../../app/Repositories/StatusRepository.php';
require_once __DIR__ . '/../../app/Actions/Calendar/FindCalendarAction.php';
require_once __DIR__ . '/../../app/Actions/Calendar/GetRecurringAvailabilityAction.php';
require_once __DIR__ . '/../../app/Actions/Calendar/DeleteCalendarEventAction.php';
require_once __DIR__ . '/../../app/Actions/Calendar/ParseCalendarDateTimeAction.php';
require_once __DIR__ . '/../../app/Actions/Calendar/ParseCalendarDateRangeAction.php';
require_once __DIR__ . '/../../app/Actions/Calendar/RescheduleCalendarAppointmentAction.php';

if (!function_exists('wp_json_encode')) {
    function wp_json_encode(mixed $value): string
    {
        return json_encode($value, JSON_THROW_ON_ERROR);
    }
}

if (!function_exists('current_time')) {
    function current_time(string $type): string
    {
        return '2026-12-08 12:00:00';
    }
}

class CalendarMutationTestSetupRepository extends SetupRepository
{
    public function __construct(public array $state) {}

    public function load(): array { return $this->state; }
    public function save(array $state): void { $this->state = $state; }
}

class CalendarMutationTestFindCalendarAction extends FindCalendarAction
{
    public function __construct() {}
    public function handle(): int { return 7; }
}

class CalendarMutationTestAppointmentRepository extends AppointmentRepository
{
    public array $row = [];
    public array $updates = [];
    public bool $conflict = false;

    public function __construct() {}
    public function findForCalendar(int $id, int $calendarId): ?array { return $id === 41 ? $this->row : null; }
    public function updateForCalendar(int $id, int $calendarId, array $data): int { $this->updates = $data; return 1; }
    public function hasConflictExcept(int $calendarId, string $start, string $end, int $appointmentId): bool { return $this->conflict; }
}

class CalendarMutationTestStatusRepository extends StatusRepository
{
    public array $row = [];
    public array $updates = [];
    public int $deletedId = 0;

    public function __construct() {}
    public function findForCalendar(int $id, int $calendarId): ?array { return $id === 23 ? $this->row : null; }
    public function updateForCalendar(int $id, int $calendarId, array $data): int { $this->updates = $data; return 1; }
    public function deleteForCalendar(int $id, int $calendarId): int { $this->deletedId = $id; return 1; }
}

final class CalendarEventMutationActionsTest extends TestCase
{
    private CalendarMutationTestSetupRepository $setup;
    private CalendarMutationTestFindCalendarAction $findCalendar;
    private CalendarMutationTestAppointmentRepository $appointments;
    private CalendarMutationTestStatusRepository $statuses;

    protected function setUp(): void
    {
        $this->setup = new CalendarMutationTestSetupRepository([
            'step' => 4,
            'availability' => [
                'timezone' => 'UTC',
                'schedule' => [
                    'wednesday' => [['start' => '08:00', 'end' => '10:00']],
                ],
            ],
        ]);
        $this->findCalendar = new CalendarMutationTestFindCalendarAction();
        $this->appointments = new CalendarMutationTestAppointmentRepository();
        $this->statuses = new CalendarMutationTestStatusRepository();
    }

    public function testDeleteMarksAnAppointmentDeletedWithoutRemovingItsRecord(): void
    {
        $this->appointments->row = ['id' => 41, 'options' => '{"source":"admin_calendar"}'];
        $action = new DeleteCalendarEventAction($this->appointments, $this->statuses, $this->setup, $this->findCalendar);

        $result = $action->handle('appointment-41');

        $this->assertSame(['kind' => 'appointment', 'recurrent' => false], $result);
        $this->assertTrue(json_decode($this->appointments->updates['options'], true)['calendar_deleted']);
        $this->assertSame(0, $this->appointments->updates['status']);
        $this->assertSame('2026-12-08 12:00:00', $this->appointments->updates['updated_at']);
    }

    public function testRescheduleUpdatesOnlyTheAppointmentAndRejectsConflicts(): void
    {
        $this->appointments->row = [
            'id' => 41,
            'start_at' => '2026-12-09 08:00:00',
            'end_at' => '2026-12-09 09:00:00',
            'options' => '{}',
        ];
        $parseRange = new ParseCalendarDateRangeAction($this->setup, new ParseCalendarDateTimeAction());
        $action = new RescheduleCalendarAppointmentAction($this->appointments, $this->findCalendar, $parseRange);

        $this->assertSame(41, $action->handle('appointment-41', '2026-12-10T10:30', '2026-12-10T11:30'));
        $this->assertSame('2026-12-10 10:30:00', $this->appointments->updates['start_at']);
        $this->assertSame('2026-12-10 11:30:00', $this->appointments->updates['end_at']);
        $this->assertSame('2026-12-08 12:00:00', $this->appointments->updates['updated_at']);

        $this->appointments->conflict = true;
        try {
            $action->handle('appointment-41', '2026-12-10T10:30', '2026-12-10T11:30');
            $this->fail('A conflicting appointment time should be rejected.');
        } catch (InvalidArgumentException $exception) {
            $this->assertSame('This time overlaps an existing appointment.', $exception->getMessage());
        }
    }

    public function testDeleteMarksOnlyTheSelectedRecurringStatusOccurrence(): void
    {
        $this->statuses->row = [
            'id' => 23,
            'type' => 1,
            'recur' => 1,
            'staff_id' => 7,
            'options' => '{"kind":"busy"}',
        ];
        $action = new DeleteCalendarEventAction($this->appointments, $this->statuses, $this->setup, $this->findCalendar);

        $action->handle('status-23-20261209');

        $options = json_decode($this->statuses->updates['options'], true);
        $this->assertSame(['deleted' => true], $options['exceptions']['20261209']);
        $this->assertSame(0, $this->statuses->deletedId);
    }

    public function testOneOffStatusCanBeDeleted(): void
    {
        $this->statuses->row = [
            'id' => 23,
            'type' => 1,
            'recur' => 0,
            'staff_id' => 7,
            'options' => '{"kind":"busy"}',
        ];
        $delete = new DeleteCalendarEventAction($this->appointments, $this->statuses, $this->setup, $this->findCalendar);
        $delete->handle('status-23');
        $this->assertSame(23, $this->statuses->deletedId);
    }

    public function testDeleteSetupAvailabilityIsScopedToOneOccurrence(): void
    {
        $delete = new DeleteCalendarEventAction($this->appointments, $this->statuses, $this->setup, $this->findCalendar);
        $delete->handle('setup-availability-20261209-0');
        $this->assertSame(
            ['deleted' => true],
            $this->setup->state['availability']['exceptions']['20261209-0']
        );

        $events = (new GetRecurringAvailabilityAction($this->setup))->handle(
            new DateTimeImmutable('2026-12-09T00:00:00+00:00'),
            new DateTimeImmutable('2026-12-10T00:00:00+00:00'),
            new DateTimeZone('UTC'),
        );
        $this->assertCount(0, $events);
    }
}