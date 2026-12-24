<?php

namespace Wappointment\Services;

use Wappointment\Helpers\Translations;
use Wappointment\Models\Order as ModelOrder;
// @codingStandardsIgnoreFile
class Order
{
    public $order = null;

    public function __construct($transaction_id)
    {
        // only accept a well-formed string id: a non-string value (e.g. integer 0) would make MySQL
        // compare the VARCHAR column numerically and match any "onsite_..." transaction id
        if (!static::isValidOnSiteTransactionId($transaction_id)) {
            throw new \WappointmentException(Translations::get('forbidden'), 1);
        }
        $this->order = ModelOrder::where('transaction_id', (string) $transaction_id)
            ->firstOrFail();
    }

    public static function isValidOnSiteTransactionId($transaction_id)
    {
        return is_string($transaction_id)
            && strlen($transaction_id) <= 64
            && preg_match('/^onsite_[a-f0-9]+$/', $transaction_id) === 1;
    }

    /**
     * The caller must prove they own the order by giving the edit_key of one of its appointments
     * (returned to the visitor when the booking was made)
     *
     * @param mixed $edit_key
     * @return void
     */
    public function assertOwnership($edit_key)
    {
        if (!is_string($edit_key) || $edit_key === '') {
            throw new \WappointmentException(Translations::get('forbidden'), 1);
        }
        foreach ($this->order->appointments as $appointment) {
            if (
                is_string($appointment->edit_key) && $appointment->edit_key !== ''
                && (int) $appointment->client_id === (int) $this->order->client_id
                && hash_equals($appointment->edit_key, $edit_key)
            ) {
                return;
            }
        }
        throw new \WappointmentException(Translations::get('forbidden'), 1);
    }

    /**
     * Undocumented function
     *
     * @return void
     */
    public function awaitPayment()
    {
        if ($this->order->isOnSite() && $this->order->isPending()) {
            // never trust the stored total: recompute it from the items and reject malformed orders
            $this->order->assertIntegrity();
            $this->order->refresh();
            $this->order->setAwaitingPayment();
            $this->order->save();
        } else {
            throw new \WappointmentException(Translations::get('forbidden'), 1);
        }
    }

    public static function refund($order_id)
    {
        $order = ModelOrder::findOrFail($order_id);
        $order->refund();
    }

    public static function markPaid($order_id, $purchase_info = '')
    {

        $order = ModelOrder::findOrFail($order_id);

        if (!empty($purchase_info)) {
            $options = $order->options;
            $options['purchase_info'] = $purchase_info;
            $order->options = $options;
        }

        $order->complete(false);

        $order->save();
    }

    public static function cancel($order_id, $cancel_info = '')
    {

        $order = ModelOrder::findOrFail($order_id);

        $order->setCancelled();

        if (!empty($cancel_info)) {
            $options = $order->options;
            $options['cancel_info'] = $cancel_info;
            $order->options = $options;
        }


        $order->save();
    }
}
