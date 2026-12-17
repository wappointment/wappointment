<?php

namespace Wappointment\Models;

use Wappointment\ClassConnect\Model;
use Wappointment\ClassConnect\ClientSoftDeletes as SoftDeletes;
use Wappointment\Formatters\BookingResult;
use Wappointment\Jobs\CleanPendingPaymentAppointment;
use Wappointment\Services\AppointmentNew;
use Wappointment\Services\Payment;
use Wappointment\Services\Ticket;
use Wappointment\WP\Helpers;
use Wappointment\ClassConnect\Carbon;

class Order extends Model
{
    use SoftDeletes;

    protected $table = 'wappo_orders';
    protected $fillable = ['transaction_id', 'status', 'total', 'refunded_at', 'client_id', 'options', 'paid_at', 'payment', 'currency', 'tax_percent', 'tax_amount'];
    protected $with = ['client', 'prices', 'appointments'];
    protected $appends = ['charge', 'payment_label', 'status_label', 'description'];

    public const STATUS_PENDING = 0;
    public const STATUS_AWAITING = 1;
    public const STATUS_PAID = 2;
    public const STATUS_CANCELLED = -1;
    public const STATUS_REFUNDED = -2;

    public const PAYMENT_ONSITE = 0;
    public const PAYMENT_STRIPE = 1;
    public const PAYMENT_PAYPAL = 2;

    public function appointments()
    {
        return $this->belongsToMany(
            Appointment::class,
            'wappo_order_price'
        );
    }
    public function getDescriptionAttribute()
    {
        return Helpers::siteName() . ' - ' . (!empty($this)) ? $this->getDescription() : '';
    }

    public function getStatusLabelAttribute()
    {
        switch ($this->status) {
            case self::STATUS_PENDING:
                return __('Pending', 'wappointment');
            case self::STATUS_AWAITING:
                return  __('Awaiting payment', 'wappointment');
            case self::STATUS_PAID:
                return  __('Paid', 'wappointment');
            case self::STATUS_CANCELLED:
                return  __('Cancelled', 'wappointment');
            case self::STATUS_REFUNDED:
                return  __('Refunded', 'wappointment');
        }
    }

    public function getPaymentLabelAttribute()
    {
        switch ($this->payment) {
            case self::PAYMENT_ONSITE:
                return __('Pay On Site', 'wappointment');
            case self::PAYMENT_STRIPE:
                return  'Stripe';
            case self::PAYMENT_PAYPAL:
                return  'Paypal';
        }
    }

    public function isPending()
    {
        return $this->status == self::STATUS_PENDING;
    }

    public function isOnSite()
    {
        return $this->payment == self::PAYMENT_ONSITE;
    }

    public function isStripe()
    {
        return $this->payment == self::PAYMENT_STRIPE;
    }

    public function isPaypal()
    {
        return $this->payment == self::PAYMENT_PAYPAL;
    }

    public function getChargeAttribute()
    {
        return $this->total + $this->tax_amount;
    }

    public function client()
    {
        return $this->belongsTo(Client::class, 'client_id');
    }

    public function scopePending($query)
    {
        return $query->where('status', 0);
    }

    public function setAwaitingPayment()
    {
        $this->status = static::STATUS_AWAITING;
        if ($this->isOnSite()) {
            $options = $this->client->options;
            if (empty($this->client->options['owes'])) {
                $options['owes'] = 0;
            }
            //set client owing
            $options['owes'] += $this->total;
            $this->client->options = $options;
            $this->client->save();
            $this->storeClient();
        }
    }

    public function storeClient()
    {
        $options = $this->options;
        if (empty($options['client'])) {
            $options['client'] = $this->client;
            $this->options = $options;
        }
    }

    public function setPaid()
    {
        $this->currency = Payment::currencyCode();
        $this->status = static::STATUS_PAID;
        $this->paid_at = Carbon::now()->format('Y-m-d H:i:s');
        $this->storeClient();
    }

    public function setPaypal()
    {
        $this->payment = static::PAYMENT_PAYPAL;
    }
    public function setStripe()
    {
        $this->payment = static::PAYMENT_STRIPE;
    }

    public function setCancelled()
    {
        $this->status = static::STATUS_CANCELLED;
        do_action('wappointment_order_refunded', $this);
        $this->cancelAllConnected();
        $this->decrementOwes();
    }

    public function refund()
    {
        if (!$this->isOnSite()) {
            //refund from the actual payment's platform
            do_action('wappointment_order_refund', $this);
        }
        do_action('wappointment_order_refunded', $this);
        $this->cancelAllConnected();

        $this->setRefund();
        $this->save();
    }

    /*
    cancel all products related to that order
    */
    public function cancelAllConnected()
    {
        foreach ($this->prices as $charge) {
            //cancel appointment
            if ($charge->appointment_id > 0 && !is_null($charge->appointment)) {
                //avoid issue with foreign key
                $appointment = $charge->appointment;
                $charge->appointment_id = null;
                $charge->save();
                Ticket::cancelTrigger(apply_filters('wappointment_appointment_get_ticket', $appointment, $this->client_id), $charge->quantity);
            }
        }
    }

    public function setAutoCancelled()
    {
        $this->status = static::STATUS_CANCELLED;
        $options = $this->options;
        $options['auto_cancelled_at'] = time();
        $this->options = $options;
        $this->save();
    }

    public function setRefund()
    {
        $this->status = static::STATUS_REFUNDED;
        $this->refunded_at = Carbon::now()->format('Y-m-d H:i:s');
    }

    public function prices()
    {
        return $this->hasMany('Wappointment\Models\OrderPrice', 'order_id');
    }


    public function clearLastAdded($appointment)
    {
        $this->cancelPreviousFromMeta($appointment);
    }

    protected function cancelPreviousFromMeta($appointment)
    {
        $reservations = $this->getReservation();
        $appointment_ids = [];
        $charge_ids = [];
        foreach ($this->prices as $charge) {
            $appointment_ids[] = $charge->appointment_id;
            $charge_ids[] = $charge->id;
        }
        AppointmentNew::silentCancel($appointment_ids, $charge_ids);

        if (!empty($reservations) && $appointment->id !== (int)$reservations[0]['appointment_id']) {
            CleanPendingPaymentAppointment::cancelReservations(array_merge($this->options, ['client_id' => $this->client_id]));
        }
    }

    public function add(TicketAbstract $ticket, $quantity = false)
    {
        // validate before any write: a non-positive quantity must never reach the order
        $quantity = static::sanitizeQuantity($quantity);

        //clear all prices by cancelling previously placed appointment silently
        $this->clearLastAdded($ticket->getAppointment());

        $this->setReservation($ticket->getAppointment()->id, $quantity);

        if ($ticket->paidWithPackage()) {
            $prices = $ticket->getPackagePrices();
            $quantity = false; //we don't buy many package at once, but just one
        } else {
            $prices = $ticket->getServicesPrices();
        }

        foreach ($prices as $price) {
            $this->recordItem($price->id, $price->price, $ticket->getAppointment()->id, $price->generateItemName($ticket), $quantity);
        }
    }

    public static function sanitizeQuantity($quantity)
    {
        if ($quantity === false || $quantity === null || $quantity === '') {
            return false;
        }
        $int = is_array($quantity) ? false : filter_var($quantity, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($int === false) {
            throw new \WappointmentException(__('The number of slots is not valid', 'wappointment'), 1);
        }
        return $int;
    }

    public function getReservation()
    {
        return empty($this->options['reservations']) ? [] : $this->options['reservations'];
    }
    public function setReservation($appointment_id, $slots)
    {
        $options = $this->options;
        $reservations = empty($options['reservations']) ? [] : [];
        $requiresNew = true;
        foreach ($reservations as $keyReservation => $reservation) {
            if ((int)$reservation['appointment_id'] === (int)$appointment_id) {
                $reservations[$keyReservation]['slots'] = $slots;
                $requiresNew = false;
            }
        }
        if ($requiresNew) {
            $reservations[] = [
                'appointment_id' => $appointment_id,
                'slots' => $slots
            ];
        }
        $options['reservations'] = $reservations;
        $this->options = $options;
        $this->save();
    }

    public function getDescription()
    {
        $description = '';
        foreach ($this->prices as $price) {
            if (!is_null($price->appointment)) {
                $description .= $price->appointment->getStaffName();
            }
            $description .=  ' - ' . $price->item_name . ' - ';
            if (!is_null($price->appointment)) {
                $description .= $price->appointment->getStartsDayAndTime($price->appointment->getStaffTZ());
            }
            $description .= " | ";
        }
        return esc_html($description);
    }

    public function recordItem($price_id, $price_value, $appointment_id, $item_name, $quantity = false)
    {
        OrderPrice::create([
            'order_id' => $this->id,
            'price_id' => $price_id,
            'item_name' => $item_name,
            'price_value' => $price_value,
            'appointment_id' => $appointment_id,
            'quantity' => $quantity === false ? 1 : static::sanitizeQuantity($quantity),
        ]);
    }

    public function refreshTotal()
    {
        $prices = OrderPrice::where('order_id', $this->id)->with('price')->get();
        $total = 0;
        foreach ($prices as $price) {
            $total += $price->price_value * ($this->getOrderPriceQuantity($price));
        }
        $this->update(
            [
                'total' => $total,
                'tax_amount' => $this->calculateTax($total)
            ]
        );
    }

    /**
     * Recomputes the total and checks every item before the order can change state.
     */
    public function assertIntegrity()
    {
        $prices = OrderPrice::where('order_id', $this->id)->get();
        if ($prices->isEmpty()) {
            throw new \WappointmentException(__('Order is not valid', 'wappointment'), 1);
        }
        foreach ($prices as $price) {
            if (!is_null($price->quantity) && (int) $price->quantity < 1) {
                throw new \WappointmentException(__('Order is not valid', 'wappointment'), 1);
            }
            if ((int) $price->price_value < 0) {
                throw new \WappointmentException(__('Order is not valid', 'wappointment'), 1);
            }
        }
        $this->refreshTotal();
    }

    public function getOrderPriceQuantity($orderPrice)
    {
        return !empty($orderPrice->quantity) ? $orderPrice->quantity : 1;
    }

    public function calculateTax($amount)
    {
        return round($amount / 100 * $this->tax_percent);
    }


    public function confirmAppointments()
    {
        foreach ($this->prices as $charge) {
            AppointmentNew::confirm($charge->appointment_id, true, $this->client, $this);
        }
    }

    public function complete($save = true)
    {
        apply_filters('wappointment_order_confirm', $this);
        $this->confirmAppointments();

        $this->setPaid();

        $this->decrementOwes();

        if ($save) {
            $this->save();
        }

        do_action('wappointment_order_completed', $this);
        $this->load('appointments'); //making sure the status of the appointment is correct

        return $this->arrayResult();
    }

    public function arrayResult()
    {
        $arrayResult = $this->toArray();

        $arrayResult['appointments'] = BookingResult::formatAppointments($this->appointments);
        return $arrayResult;
    }

    public function decrementOwes()
    {
        if ($this->isOnSite()) {
            $options = $this->client->options;

            //set client owing
            $options['owes'] -= $this->total;
            if ($options['owes'] < 0) {
                $options['owes'] = 0;
            }
            $this->client->options = $options;
            $this->client->save();
        }
    }
}
