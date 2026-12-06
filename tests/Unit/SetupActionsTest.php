<?php
declare(strict_types=1);

use PHPUnit\Framework\TestCase;
use Wappointment\Actions\Installation\CreateInstallationTablesAction;
use Wappointment\Actions\Setup\FinishSetupAction;
use Wappointment\Actions\Setup\SaveAvailabilityAction;
use Wappointment\Actions\Setup\SaveServiceAction;
use Wappointment\Actions\Setup\StartSetupAction;
use Wappointment\Repositories\SetupRepository;
use Wappointment\UseCases\Setup\StartSetupUseCase;

require_once __DIR__ . '/../../app/Actions/Installation/CreateInstallationTablesAction.php';
require_once __DIR__ . '/../../app/Repositories/SetupRepository.php';
require_once __DIR__ . '/../../app/Actions/Setup/StartSetupAction.php';
require_once __DIR__ . '/../../app/Actions/Setup/SaveAvailabilityAction.php';
require_once __DIR__ . '/../../app/Actions/Setup/SaveServiceAction.php';
require_once __DIR__ . '/../../app/Actions/Setup/FinishSetupAction.php';
require_once __DIR__ . '/../../app/UseCases/Setup/StartSetupUseCase.php';

class SetupTestRepository extends SetupRepository
{
    public array $state = [];
    public int $pages = 0;
    public function load(): array { return $this->state; }
    public function save(array $state): void { $this->state = $state; }
    public function defaults(): array { return ['step' => 0]; }
    public function userExists(int $id): bool { return $id === 1; }
    public function createBookingPage(string $title, string $buttonTitle): int { $this->pages++; return 42; }
}

final class SetupActionsTest extends TestCase
{
    private SetupTestRepository $repository;

    protected function setUp(): void
    {
        $this->repository = new SetupTestRepository();
    }

    private function availability(): array
    {
        return [
            'name' => 'Staff', 'user_id' => 1, 'avatar' => '', 'timezone' => 'UTC', 'horizon' => 60,
            'schedule' => array_fill_keys(
                ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
                []
            ),
        ];
    }

    public function testFullFlowAndRepeatedCompletion(): void
    {
        (new StartSetupAction($this->repository))->handle();
        $availability = $this->availability();
        $availability['schedule']['monday'] = [['start' => '08:00', 'end' => '12:00']];
        $this->assertSame(2, (new SaveAvailabilityAction($this->repository))->handle($availability)['step']);
        $service = [
            'name' => 'Consultation', 'duration' => 60, 'address_enabled' => true,
            'address' => 'Example Street', 'phone' => true, 'countries' => 'GB, US',
        ];
        $saved = (new SaveServiceAction($this->repository))->handle($service);
        $this->assertTrue($saved['service']['address_enabled']);
        $this->assertTrue($saved['service']['phone']);
        $widget = ['create_page' => true, 'page_title' => 'Booking', 'button_title' => 'Book now', 'popup' => true];
        $finish = new FinishSetupAction($this->repository);
        $this->assertSame(42, $finish->handle($widget)['booking_page']);
        $this->assertSame(42, $finish->handle($widget)['booking_page']);
        $this->assertSame(1, $this->repository->pages);
    }

    public function testDatabaseTablesAreCreatedBeforeSetupStarts(): void
    {
        $tablesAction = new class($this->repository) extends CreateInstallationTablesAction {
            public int $stepWhenCalled = -1;

            public function __construct(private SetupTestRepository $repository) {}

            public function handle(): void
            {
                $this->stepWhenCalled = (int) ($this->repository->state['step'] ?? 0);
            }
        };
        $useCase = new StartSetupUseCase(new StartSetupAction($this->repository), $tablesAction);

        $result = $useCase->handle();

        $this->assertSame(0, $tablesAction->stepWhenCalled);
        $this->assertSame(1, $result['step']);
    }

    public function testRejectsOverlappingAvailabilityWithoutSaving(): void
    {
        (new StartSetupAction($this->repository))->handle();
        $input = $this->availability();
        $input['schedule']['monday'] = [
            ['start' => '08:00', 'end' => '10:00'],
            ['start' => '09:00', 'end' => '11:00'],
        ];
        try {
            (new SaveAvailabilityAction($this->repository))->handle($input);
            $this->fail('Overlapping times were accepted.');
        } catch (InvalidArgumentException $exception) {
            $this->assertSame(1, $this->repository->state['step']);
        }
    }

    public function testRejectsMalformedSchedule(): void
    {
        (new StartSetupAction($this->repository))->handle();
        $input = $this->availability();
        $input['schedule']['monday'] = ['invalid'];
        $this->expectException(InvalidArgumentException::class);
        (new SaveAvailabilityAction($this->repository))->handle($input);
    }

    public function testAllowsMidnightAsAvailabilityEnd(): void
    {
        (new StartSetupAction($this->repository))->handle();
        $input = $this->availability();
        $input['schedule']['monday'] = [['start' => '23:00', 'end' => '24:00']];

        $result = (new SaveAvailabilityAction($this->repository))->handle($input);

        $this->assertSame('24:00', $result['availability']['schedule']['monday'][0]['end']);
    }

    public function testRequiresDeliveryDetailsAndCannotSkipSteps(): void
    {
        (new StartSetupAction($this->repository))->handle();
        try {
            (new FinishSetupAction($this->repository))->handle([]);
            $this->fail('Setup skipped required steps.');
        } catch (InvalidArgumentException $exception) {
            $this->assertSame(1, $this->repository->state['step']);
        }
        (new SaveAvailabilityAction($this->repository))->handle($this->availability());
        $this->expectException(InvalidArgumentException::class);
        (new SaveServiceAction($this->repository))->handle(['name' => 'Test', 'duration' => 60, 'phone' => true]);
    }

    public function testFinishesWithoutCreatingPage(): void
    {
        $this->repository->state = ['step' => 3];
        $state = (new FinishSetupAction($this->repository))->handle(['button_title' => 'Book now']);
        $this->assertSame(0, $state['booking_page']);
        $this->assertSame(0, $this->repository->pages);
    }

    public function testSetupIsCompleteOnlyAfterFinalStep(): void
    {
        $this->assertFalse($this->repository->isComplete());
        $this->repository->state = ['step' => 3];
        $this->assertFalse($this->repository->isComplete());
        $this->repository->state = ['step' => 4];
        $this->assertTrue($this->repository->isComplete());
    }
}
