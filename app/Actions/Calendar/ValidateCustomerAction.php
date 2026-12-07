<?php
declare(strict_types=1);

namespace Wappointment\Actions\Calendar;

class ValidateCustomerAction
{
    public function handle(array $input): array
    {
        $name = sanitize_text_field((string) ($input['customer_name'] ?? ''));
        $email = sanitize_email((string) ($input['customer_email'] ?? ''));
        if ($name === '' || strlen($name) > 255 || !is_email($email)) {
            throw new \InvalidArgumentException('Enter the customer name and a valid email address.');
        }
        return [$name, $email];
    }
}
