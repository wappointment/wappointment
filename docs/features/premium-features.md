# Wappointment premium feature inventory

Draft for review. Each checkbox represents a feature to turn into observable
behaviours and integration tests. An unchecked item is not a failure. The
[free-plugin inventory](feature-inventory.md) is maintained separately.

## Review environment and limits

- The sibling add-on source trees were copied into a disposable local
  WordPress site. Packaged `dist/` assets were used where a source tree did
  not contain built assets. These builds may differ from the current source.
- The supplied license was registered through the plugin's normal workflow.
  The local site may count as an attached licensed site; do not include the
  license, site key or private calendar feed URLs in screenshots or tests.
- Standalone profile: Services Suite, Staff, Group, Packages, Stripe, PayPal,
  Calendar Sync and Twilio were activated. Services Suite, Group and Packages
  were installed through the add-on screen, followed by its database update.
- WooCommerce profile: standalone Packages, Stripe and PayPal were deactivated
  as intended, and WooCommerce plus the Wappointment WooCommerce add-on were
  activated. WordPress was upgraded from 6.4.3 to 7.2 and WooCommerce 11.4.1
  was installed. WooCommerce's package-install step was also run.
- The WooCommerce add-on declares testing through WooCommerce 9.3; its
      compatibility with 11.4.1 needs further testing.
- Mailchimp and Wappointment Extended were excluded at the user's request.
- Features below combine observed screens and source inspection. External
  payment, SMS, calendar subscriptions and license lifecycle flows were not
  fully tested; they need provider credentials or a suitable test double.
- WordPress HTTP blocking and mail suppression are enabled in the review site,
      but they are not a complete network firewall: the license registration used
      the plugin's own HTTP client. Cron is disabled for this review.

## Services Suite

- [ ] Create and manage additional services beyond the free limit.
- [ ] Offer multiple durations and duration-specific prices for a service.
- [ ] Create multiple delivery modalities and assign them to services.
- [ ] Restrict a booking widget or shortcode to a specific service.
- [ ] Create, edit, reorder and delete custom client fields: text, textarea,
      checkbox, checkboxes, dropdown, radio selection and date.
- [ ] Configure field requirements, options, defaults and applicable date,
      address or text validation.
- [ ] Include custom fields in booking forms, client data, notifications and
      calendar descriptions.
- [ ] Restrict recurring availability blocks or extra free slots to selected
      services and locations; validate bookings against those conditions.

## Calendars and Staff

- [ ] Add multiple staff calendars and associate them with WordPress accounts.
- [ ] Set each staff member's schedule, timezone, permissions and services.
- [ ] Let visitors select a staff member, use staff-first or random selection,
      or restrict a widget/shortcode to a specific staff member.
- [ ] Maintain correct availability and appointment ownership per staff member.

## Group Events

- [ ] Create a group service and set capacity and maximum slots per client.
- [ ] Configure whether a group event can only be scheduled by staff.
- [ ] Let multiple clients book remaining capacity for the same event, showing
      the remaining slots.
- [ ] Collect participant names and email addresses where configured.
- [ ] Create group events from the admin calendar, including recurring events.
- [ ] Show and manage attendees, participant cancellations and applicable
      rescheduling, notifications and appointment history.
- [ ] Apply group capacity and participant handling to packages or
      WooCommerce where those integrations are enabled.

## Standalone Packages

- [ ] Create, edit, reorder and delete packages of hours or sessions.
- [ ] Select eligible services and configure package descriptions, price,
      credit variations and optional expiry.
- [ ] Sell a package using an enabled standalone payment method and provide
      a package code to the client.
- [ ] Redeem a valid code when booking, deduct the appropriate credits and
      reject ineligible, expired or insufficient-credit bookings.
- [ ] List client packages, remaining credits, expiry and codes; top up
      credits or extend expiry with confirmation.
- [ ] Send relevant purchase, package-code and top-up notifications.

## Standalone Stripe

- [ ] Configure publishable and secret/restricted keys, supported currency,
      test mode and the enabled state.
- [ ] Present cardholder and Stripe Elements card fields in the booking
      checkout; handle validation and payment errors.
- [ ] Process and confirm a successful payment and handle provider-specific
      cancellation or refund flows.

## Standalone PayPal

- [ ] Configure client ID, secret, live/test mode, supported currency and the
      enabled state; optionally disable card funding.
- [ ] Present PayPal checkout and handle approval, cancellation and errors.
- [ ] Confirm a completed payment and handle provider-specific refunds.

## Calendar Sync

- [ ] Enable and copy a staff member's private ICS feed URL for subscription.
- [ ] Regenerate or disable the feed URL; the previous URL should stop working
      when replaced or disabled.
- [ ] Export eligible appointments and changes to a subscribing calendar.

## Twilio SMS

- [ ] Configure a Twilio account and sender number and check account balance.
- [ ] Enable client confirmation, reschedule and cancellation SMS messages.
- [ ] Create, edit and preview timed SMS reminders and notification content.
- [ ] Send SMS messages through Twilio and handle delivery/provider errors.

## WooCommerce

- [ ] Create or link WooCommerce products when selling appointment services;
      keep product and service price/metadata synchronized as supported.
- [ ] Choose or create a checkout page, configure slot reservation timeout
      and set popup behavior after payment.
- [ ] Start WooCommerce checkout from the booking flow and use enabled
      WooCommerce payment methods.
- [ ] Confirm appointments or package credits when an order is paid; handle
      pending, cancelled and refunded orders and associated appointments.
- [ ] Sell packages of hours or sessions using WooCommerce and manage client
      credits, package codes and relevant notifications.
- [ ] Display appointment information in WooCommerce order details and emails.

## Observed so far

- A group service with 20 slots was saved and assigned to staff. Two demo
  participants booked the same time; the second saw 19 slots remaining.
- A second staff calendar and WordPress account were created. An hours package
  with a selected service and 10 credits was saved in the standalone profile.
- The calendar feed was enabled; attempting to disable it returned HTTP 500 in
  this fixture. Subscription and old-link invalidation were not verified.
- Stripe, PayPal and Twilio configuration screens opened in the standalone
      profile. Provider accounts were not configured and no payment or SMS was sent.
- On WordPress 7.2 / WooCommerce 11.4.1, the WooCommerce profile's package
  installation completed, and saving a priced service created a published
      WooCommerce product. Selecting a 60 EUR package reached a reserved-slot
      payment step showing a 0 EUR total; its Pay now link led to an empty cart
      asking for product options. This mixed-profile fixture needs investigation;
      checkout and payment were not completed.
- Service saves emitted a Vue error despite showing success; the group slot
  picker emitted a duplicate-key warning. These observations need focused
  reproduction and are not proof that every related workflow fails.