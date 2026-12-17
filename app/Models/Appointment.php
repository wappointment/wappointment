<?php

namespace Wappointment\Models;

use DateTime;
use Wappointment\Models\Appointment\ManipulateCancelReschedule;
use Wappointment\Models\Appointment\ManipulateDotcom;
use Wappointment\Models\Appointment\ManipulateDuration;
use Wappointment\Models\Appointment\ManipulateIcs;
use Wappointment\Models\Appointment\ManipulateLinks;
use Wappointment\Models\Appointment\ManipulateLocation;
use Wappointment\Models\Appointment\ManipulateService;
use Wappointment\Models\Appointment\ManipulateStaff;
use Wappointment\Models\Appointment\ManipulateType;
use Wappointment\Models\Appointment\Recurrence;
use Wappointment\Models\CanLock;
use Wappointment\Services\Availability;
use Wappointment\Services\DateTime as ServicesDateTime;
use Wappointment\Services\JobHelper;

class Appointment extends TicketAbstract
{
    use CanLock;
    use ManipulateIcs;
    use ManipulateType;
    use ManipulateLinks;
    use ManipulateStaff;
    use ManipulateDotcom;
    use ManipulateService;
    use ManipulateDuration;
    use ManipulateLocation;
    use ManipulateCancelReschedule;
    protected $table = 'wappo_appointments';

    protected $fillable = [
        'start_at', 'end_at', 'edit_key', 'client_id',
        'status', 'type', 'staff_id', 'service_id', 'options', 'location_id',
        'recurrent', 'parent',
        'created_at', 'updated_at',
    ];


    public const TYPE_PHYSICAL = 0;
    public const TYPE_PHONE = 1;
    public const TYPE_ZOOM = 5;
    public const STATUS_AWAITING_CONFIRMATION = 0;
    public const STATUS_CONFIRMED = 1;

    protected $appends = [
        'duration_sec', 'location_label',
        'can_cancel_until', 'can_reschedule_until',
        'cancel_until_text', 'reschedule_until_text'
    ];
    private $shared_client = null;

    public function order()
    {
        return $this->belongsToMany(Order::class, 'wappo_order_price', 'appointment_id', 'order_id');
    }

    public function setSharedClient($client)
    {
        $this->shared_client = $client;
    }

    public function getClientModel()
    {
        return !empty($this->shared_client) ? $this->shared_client : $this->client;
    }

    public function getClientMethodOrEmpty($key)
    {
        $cmodel = $this->getClientModel();

        if ($cmodel && !is_null($cmodel) && in_array($key, ['getPhone', 'getNameForDotcom', 'getEmailForDotcom'])) {
            return call_user_func([$cmodel, $key]);
        }
        return '';
    }

    public function service()
    {
        return $this->belongsTo(Service::class, 'service_id');
    }

    public function location()
    {
        return $this->belongsTo(Location::class, 'location_id');
    }

    public function client()
    {
        return $this->belongsTo(Client::class, 'client_id');
    }

    public function getTitle($includes_buffer = true)
    {
        return apply_filters('wappointment_get_title', $this->getStatusTag() .
            $this->getServiceName() . ' ' .
            $this->getDuration() .
            ($includes_buffer ?
                $this->getBuffer() :
                '') . ' - ' . $this->getClientMethodOrEmpty('getNameForDotcom'), $this);
    }

    public function getIdentifier()
    {
        return preg_replace('/[^\da-z]/i', '', md5(get_site_url()) . '-' . $this->start_at->timestamp . strtolower($this->getStaffName() . '-' . $this->getTitle()));
    }

    public function tryDestroy($force = false)
    {
        if ($force || !$this->isLocked()) {
            //make sure there is no remaining charge connected
            $this->clearConnectedCharges();
            $this->incrementSequence();
            JobHelper::dcCancel($this);
            $this->destroy($this->id);
            (new Availability($this->getStaffId()))->regenerate();
        }
    }

    private function clearConnectedCharges()
    {
        OrderPrice::where('appointment_id', $this->id)->update(['appointment_id' => null]);
    }

    public function getStatusTag()
    {
        return $this->isPending() ? '[Pending]' : '';
    }

    public function isPending()
    {
        return $this->status == static::STATUS_AWAITING_CONFIRMATION;
    }

    public function isConfirmed()
    {
        return $this->status === self::STATUS_CONFIRMED;
    }

    public function toArraySpecial()
    {
        $array = $this->toArray();
        $array['start_at'] = $this->start_at->timestamp;
        $array['end_at'] = $this->end_at->timestamp;
        $array['type'] = $this->getLocationSlug();
        $array['client'] = $this->getClientModel(); //important for save to calendar button

        if (!empty($array['client'])) {
            //important for date conversion for i18n dates
            $array['converted'] = ServicesDateTime::i18nDateTime(
                $this->start_at->timestamp,
                $array['client']['options']['tz']
            );
        }


        $array['video_meeting'] = $this->videoAppointmentHasLink();
        $staff = $this->getStaff();
        $array['ics_organizer'] = 'ORGANIZER;CN=' . $staff->staff_data['name'] . ':mailto:' . $staff->emailAddress();
        $array['edit_key_original'] = $array['edit_key'];
        if (!empty($array['options']['providers'])) {
            unset($array['options']['providers']);
        }
        unset($array['id']);
        return $array;
    }

    public function getAppointment()
    {
        return $this;
    }

    /**
     * Edit keys are 32 lowercase hex chars (bin2hex(random_bytes(16)) or legacy md5).
     * Rejecting anything else prevents MySQL type juggling (e.g. appointmentkey: 0
     * matching every key starting with a letter) and NULL lookups.
     */
    public static function isValidEditKey($key): bool
    {
        return is_string($key) && preg_match('/^[a-f0-9]{32}$/', $key) === 1;
    }

    public static function assertValidEditKey($key): string
    {
        if (!static::isValidEditKey($key)) {
            throw new \WappointmentException(__("Malformed parameter", 'wappointment'), 1);
        }
        return $key;
    }

    public function scopeRecurrentControllers($query)
    {
        return $query->where('recurrent', 1)->where('parent', 0);
    }

    public function getRecurrence()
    {
        return new Recurrence($this);
    }
}
