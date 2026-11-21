# Wappointment screen and behaviour inventory

Draft for review, 21 November 2026. This is an inventory of what was visible
and a starting point for an exhaustive specification, **not a claim that every
combination has been tested**.

## Review environment and evidence

- Wappointment 2.7.7, WordPress 6.4.3, PHP 8.2, MariaDB 11.4 and the
  Twenty Twenty-Four theme, in separate local Docker containers.
- Fresh installation with one administrator/staff member, one free 60-minute
  in-person service and the default recurring weekday availability. The
  administrator calendar used UTC; the browser detected Europe/Brussels.
- No paid add-ons were activated. WordPress external HTTP requests were blocked;
  no real email, SMS, payment, calendar or video integration was configured or
  verified. The browser could still load third-party resources such as embedded
  Google Maps; blocking WordPress HTTP is not a browser network firewall.
- For the mail follow-up, a review-only WordPress must-use hook redirected
  `wp_mail` through a MailHog container on the private Docker network. It
  captured test messages locally, not delivery to real recipients or a provider.
  MailHog stores its inbox in memory and restarting it clears the messages.
- The checkout's existing Composer autoloader did not contain the plugin's
  namespace and its dependencies did not match the plugin manifest. A separate
  copy was made and dependencies were installed from the lock file. The
  WordPress image also needed `pdo_mysql`. The working tree was not modified to
  make the installation run. Built frontend assets came from the checkout.
- **Exercised** below means an action was actually performed in this setup.
  **Visible** means the screen or control was seen but its result was not
  necessarily tested. **Source** marks additional surfaces found in code.
  Settings and labels can vary by version, configuration, role and add-on.

The review site currently runs at `http://127.0.0.1:32769/` with containers
`wap-behaviour-wordpress` and `wap-behaviour-db`. It is a disposable test
site, not a production installation. Its dynamically assigned port can change
after a container restart. Test appointments were cancelled; review pages and
test data remain. A test client was soft-deleted and then restored by a new
booking in the follow-up checks. A test service remains soft-deleted, with its
relationship rows still in the database.
The local mail hook and `wap-behaviour-mailhog` remain active for continued
review. At the last check there were no appointments or status overrides, five
reminder templates, 54 queued jobs and one deliberately failed job. Jobs and
other disposable test data remain; do not treat this database as clean.

## Initial setup

### Welcome

- **Exercised:** Activating the plugin exposes Wappointment in the WordPress
  menu. Opening it before setup shows a welcome screen with a Start button and
  support link.
- **Exercised:** Start begins installation and moves into the three-step wizard.
  Without `pdo_mysql`, it instead reported that the PHP module was required.

### 1. Weekly Availability

- **Visible:** Select an existing WordPress account or enter an email to create
  one, edit the staff name/avatar, choose a timezone, set available booking days
  and edit a recurring weekly schedule.
- **Visible:** The default horizon was 60 days; Monday-Friday initially contained
  08:00-12:00 and 14:00-19:00, with weekends empty. The grid has interval
  controls, hour-range controls and editable/removable availability blocks.
- **Exercised:** Next saved the default schedule and advanced. Back is offered;
  individual drag, resize, deletion, validation and account creation were not
  exercised.

### 2. Service Setup

- **Visible:** Service name, duration and multiple selectable delivery types:
  video meeting, address and phone. Video exposes provider choices; address
  exposes an address field and map; phone exposes accepted countries. There is
  also a checkbox requiring the client to provide a phone number.
- **Exercised:** Next remained disabled with incomplete required fields. An
  address service with a name and address enabled Next and saved successfully.
  Selecting phone without accepted countries showed “Element is required”.
- **Visible:** Delivery choices are not mutually exclusive; selecting address
  did not automatically deselect phone.

### 3. Booking Widget Setup

- **Visible:** Preview a booking button, choose whether to create a booking
  page, edit its title and configure button title, popup, close-only-by-cross,
  centering, automatic calendar opening, full-width calendar, week view,
  staff-first selection and random staff selection. Some choices are disabled
  depending on other choices.
- **Exercised:** Completing setup with the default popup created a published
  Booking page containing a `[wap_widget ...]` shortcode and opened Calendar.
  The first Calendar visit displayed a welcome modal describing its uses.

## Admin screens

### Calendar

- **Visible:** Weekly time grid, previous/next week, staff selector, timezone,
  interval control and free-slot count. The first-visit modal describes
  reviewing appointments and availability, blocking busy time, adding extra
  available time and booking on a client's behalf.
- **Exercised:** Navigating to the following week displayed the rescheduled
  appointment. Selecting it opened Appointment details with client name and
  email, service, duration, delivery location, date, time and timezone.
- **Exercised:** A 10:00 Europe/Brussels booking appeared at 09:00 UTC in the
  admin calendar, consistent with the displayed timezone difference.
- **Exercised:** A manually approved booking changed from pending to confirmed
  through the appointment's confirmation action; see the database flow below.
- **Exercised with programmatic selection:** The calendar's selection API was
  used to select a time range because pointer dragging in the hidden review
  browser did not open the selection dialog. The resulting Choose an action
  dialog offered booking for a client, opening the time and blocking it.
  Confirmation created a free block on a normally closed Saturday, a busy
  block on a weekday, and an admin booking in separate tests. Both blocks were
  deleted afterward. Actual pointer/drag interaction remains unverified.
- **Exercised:** A free Saturday block added a booking slot; a busy weekday
  block removed its corresponding slot. Deleting each block returned the
  displayed weekly free-slot count to its previous value; on a later widget
  visit, the Saturday was unavailable again and the weekday slot reappeared.
  The block action's confirmation heading said “Do you really want to
  cancel”, despite blocking time rather than cancelling an existing
  appointment.
- **Observed detail to review:** With calendar timezone UTC and browser
  timezone Europe/Brussels, the programmatic selection drawn at 10:00–11:00
  UTC displayed 11:00–12:00 in the Choose an action heading. The saved
  interval was 10:00–11:00 UTC. Whether the same mismatch occurs with a real
  mouse selection remains unverified.
- **Exercised:** Booking for a client offered the service, location and
  duration, then email and full name. Confirm Booking created a confirmed
  appointment. A Vue warning about mutating the `endTime` prop appeared when
  choosing duration; it did not prevent this test booking.
- **Exercised:** Calendar Edit preferences offered displayed hours, interval
  and colors. Changing the interval from 60 to 30 minutes and saving showed
  half-hour grid lines and persisted after reload; it was restored to 60.
- **Not exercised:** Changing staff/timezone, calendar pointer/drag operations,
  imported-event muting and broader availability conflict handling.

### Orders

- **Visible:** An Orders table with columns `#`, Client, Total, Order, Paid at
  and Created at, plus Screen Options.
- **Not exercised:** A paid order, payment state, refund, sorting, pagination,
  order details or behaviour with payment add-ons.

### Clients

- **Visible:** Screen Options, a client search, Add/Edit Custom Fields and a
  table with client identity/contact details, timezone and phone. Row action
  icons are present.
- **Exercised:** The booked test client appeared with email and browser timezone.
  Searching for a nonmatching string produced no rows; searching for the
  client's name returned the row.
- **Exercised:** Add/Edit Custom Fields opened a premium-feature prompt for
  the Services Suites add-on, with Back and Get the Addon.
- **Exercised:** Editing a test client's name and saving returned to the list
  with a success notification. Delete required confirmation; confirming
  removed the client from the list, including after reload. A subsequent
  booking with that email restored the client. Screen Options offered 10, 20,
  50 and 100 results per page; 20 was selected and then restored to 10, which
  remained selected after reload.
- **Not exercised:** Editing phone data, pagination with enough clients for
  multiple pages, and custom-field management with the add-on installed.

### Settings: Calendars & Staff

- **Visible:** Table of staff/calendars with name, timezone, weekly
  availability, assigned services, integrations and `.ICS` sync. Create,
  Edit weekly availability, Assign services, Connect Account and Connect
  `.ICS` calendar controls are present. Integration icons include Zoom,
  Google Calendar and Google Meet.
- **Exercised:** Edit opened the account, timezone and recurring schedule editor
  used in setup, including the booking horizon and weekly blocks.
- **Exercised:** Assign services opened a multi-select of available services.
  Adding a newly created test service and saving showed both services on the
  staff row. After that test service was deleted, only the original service
  appeared on the staff row after reload.
- **Not exercised:** Creating/removing staff, external account connection,
  `.ICS` import, sync frequency/conflicts and role access.

### Settings: Services

- **Visible:** Manage services and Sell packages; a service list shows name,
  price/free status, durations and delivery modalities. Controls include Add
  1-to-1 service, Add Group service, and Manage delivery modalities. The
  existing row has action icons.
- **Exercised:** Add 1-to-1 service opened an editor with service name, Sell
  service, short description, one or more durations, delivery modalities,
  booking fields and Save. Email is checked and disabled; Full Name was checked
  and Phone unchecked. Add Custom Field is offered. Save was disabled with an
  empty service name.
- **Exercised:** With a name but no delivery modality selected, Save returned
  an HTTP 500, displayed “Please select how do you deliver the service” and
  “Error while saving”, and left no database changes in the snapshot. The
  location tile was visible before selection; clicking it selected it.
  Selecting that modality and saving created the free service. Editing its
  name persisted, and deletion required confirmation and removed it from the
  list. The service-save UI also logged a Vue `TypeError` about reading `data`
  from undefined, despite showing success and persisting the changes; this
  needs investigation, not an assumption that all save side effects completed.
- **Exercised:** Sell packages opened an unlock prompt for the Packages add-on.
  The underlying screen also showed currency, tax and On Site, Stripe, PayPal
  and WooCommerce payment controls; their configuration was not tested.
- **Visible:** Manage delivery modalities lists Video meeting, At a Location
  and By Phone, with Create and row actions.
- **Exercised:** Create modality opened the Services Suites premium prompt.
  Editing the built-in address modality exposed name, type, address and an
  optional description; a temporary name change was saved and then restored.
  The editor loaded an embedded Google Maps request.
- **Not exercised:** Service duplication, modality creation/deletion with the
  add-on, multiple durations/modalities, paid service checkout, group booking
  and add-on-specific settings.

### Settings: Emails & SMS

- **Visible:** Initial templates for confirmed, pending, rescheduled and
  cancelled appointments, plus a reminder shown as one day before the
  appointment. Rows have edit and other action controls; system templates had
  disabled delete controls in this installation. Add Email Reminder and Add
  SMS reminder are offered.
- **Exercised:** Editing the confirmation opened subject and header-image
  controls, a rich-text editor with formatting, Fields, Links and Shows when
  controls, footer links for calendar save/reschedule/cancel, footer note,
  primary color, Save and Send Preview.
- **Visible:** Email sending method is reported as configured, with a
  reconfiguration control and a SendGrid recommendation. This label alone
  does **not** establish that email delivery works.
- **Exercised:** The confirmation template subject was temporarily changed,
  saved and restored; the database effect is recorded below.
- **Exercised:** Send Preview reported success and the local MailHog sink
  captured the confirmation preview. A new email reminder defaulted to one day
  before the appointment; it was saved, unpublished, republished, duplicated
  and deleted, with the duplicate also saved and deleted. Both saved rows
  appeared after reload. Reminder rows emitted Vue `labels` warnings during
  these actions.
- **Exercised with manual queue execution:** Local confirmation, reminder and
  admin new-appointment messages reached MailHog; a temporarily unavailable
  sink exercised retry and failure handling. See the queue database flow below.
- **Not exercised:** Real recipient/provider delivery, email configuration,
  automatic reminder timing/cron, SMS setup and conditional content rendering.

### Settings: Appearance

- **Visible:** Two tabs: Customize and Insert. Customize shows a booking-form
  preview, Save, Edit Text, Edit Color, General and steps 1-9. The available
  preview steps depend on configuration.
- **Exercised:** Insert offers creation of a new page, insertion using a
  shortcode or the WordPress widget. It recognizes the existing booking page
  and offers Edit and View.
- **Exercised:** Using a Shortcode exposed a button title, popup, centering,
  auto-open, full-width, week view, staff-first and random-selection options;
  it generated a shortcode and offered Copy.
- **Attempted, not verified:** Changing the “When” field using automated
  input and saving showed “Saved successfully!”, but the edited text did not
  persist after reload. The editor emitted Vue rendering warnings. Because the
  test used a hidden browser and synthetic interaction, reproduce using a
  normal visible browser before attributing this to the product. The first
  save inserted widget settings containing the original value.
- **Not exercised:** Successfully saving customized copy/colors, each preview
  step, widget placement, generated option combinations or theme/mobile
  compatibility.

### Settings: Advanced

The following controls were **visible**. Force account email was toggled and
restored; other controls were not individually changed or verified:

- Scheduling: automatic/manual approval; date and time formats; start day of
  admin week and option to apply it to the frontend; booking lead time; allow
  cancellation and rescheduling and their time limits; editing the respective
  page texts; video link availability before the appointment; buffer time;
  automatic cancellation of pending unpaid appointments.
- Edge cases: limit active bookings per client and per staff; autofill for
  logged-in users; force account email; Wappointment cache; staff advanced
  description; recognize FREE status in `.ICS`; invoice data; opening time for
  a new available day; native WordPress remote requests; private Jitsi URL;
  fluid availability/additional starting times; WordPress roles listed for
  calendar creation; editable reschedule/cancel page; health; manager role;
  larger price range.
- Notifications: recipient email, weekly and daily summaries, and notifications
  for new, pending, cancelled and rescheduled appointments; email method
  reconfiguration.
- Verify defaults, units, validation, persistence and interactions between
  these settings before treating their labels as a behavioural contract.

### Addons

- **Exercised:** Opening Addons showed a consent modal asking to connect to
  wappointment.com, with Back, Confirm and a checked Remember option. No
  connection was confirmed, so the catalogue and its actions were not reviewed.

### Help

- **Visible:** Support form with name, email, subject and message, an option to
  show data sent with the message, and Send Message. The page advertises
  English, Spanish and French support.
- **Not exercised:** Submission, transmitted diagnostics, validation or
  external support service.

## Frontend screens and flows

### Booking page / widget

- **Exercised:** The generated page displayed Book now; selecting it opened a
  popup. With one staff member, one service, one duration and one location,
  these were already shown in the summary rather than requiring separate
  choices.
- **Visible:** Month calendar with previous/next navigation, available dates,
  browser timezone and slots grouped as Morning, Afternoon and Evening.
  Past/unavailable dates were not selectable in the observed view.
- **Exercised:** Selecting a slot showed service, location and time, an address
  link, required email and full-name fields, Back and Confirm. The logged-in
  user's email/name were initially filled in; they were changed to test values.
- **Exercised:** Confirm created a free booking and showed Appointment Booked,
  date/time, service, duration, address and Save it to your calendar. Opening
  the latter offered Google, Outlook, Outlook Live, iCal and Yahoo; the Outlook
  and iCal options contained calendar data with appointment-management links.
  External calendar applications were not opened.
- **Exercised:** The booked time no longer appeared as an available slot in the
  subsequent reschedule picker. This is one conflict case, not a full
  double-booking or concurrency test.
- **Exercised:** After cancellation, reopening the booking widget showed both
  the original 09:00 and rescheduled 10:00 Europe/Brussels slots on the same
  date. Entering an invalid email disabled Confirm; replacing it with a
  syntactically valid test email enabled Confirm. The form was not submitted.
- **Not exercised:** Guest booking, other invalid fields, multiple staff/services/
  locations/durations, phone/video, no availability, week mode, payment, group
  capacity, custom fields, keyboard/mobile accessibility and error handling.

### Reschedule

- **Exercised:** The appointment-specific link opened a page with client,
  service, staff, location, original time and countdown. Reschedule opened a
  slot picker; selecting a different time and confirming showed the new time
  in the booking confirmation. The new time also appeared in the admin calendar
  and when subsequently opening the cancellation page.
- **Observed detail to review:** Immediately after confirmation, the original
  appointment-details block above the confirmation still showed the old time;
  the confirmation itself showed the new time.
- **Not exercised:** Expired/invalid links, disabled rescheduling, cutoff
  boundaries, concurrent changes and email delivery.

### Cancel

- **Exercised:** The appointment-specific cancellation link showed the updated
  appointment details. Cancel prompted “Are you sure you want to cancel your
  appointment?”; Confirm displayed “Appointment has been cancelled!”.
- **Exercised:** On a later visit to the booking widget, both the original and
  rescheduled slots were offered again. This does not establish how quickly
  availability refreshed immediately after cancellation.
- **Exercised:** Reloading another cancelled appointment's link showed “Can't
  find appointment” after an HTTP 500 was reported in the browser console;
  no second cancellation action was offered.
- **Not exercised:** Other expired/invalid links, cancellation cutoffs and
  notification delivery.

### Appointment history and other frontend surfaces

- **Exercised:** A separate page containing `[wap_history]` and
  `[wap_staff_history]`, viewed as the administrator after cancellation,
  showed “No appointments found.” and an empty staff table headed Date and
  time, Service and Client.
- **Exercised:** With an admin-created booking for another client, client
  history remained empty while staff history showed the appointment, client
  name/email, service/location and Cancel/Reschedule links. With a booking
  under the logged-in administrator's own email, both history tables contained
  it: client history showed 09:00 Europe/Brussels and staff history showed
  the same instant as 08:00 UTC. Each offered Cancel and Reschedule.
- **Exercised, limited:** An unauthenticated HTTP request to the empty history
  page rendered “No appointments found.” for both shortcodes. This did not
  test a guest visit while appointments existed or JavaScript interactions.
- **Source:** The plugin also registers `[wappointment_page]` and handles
  appointment view, new-appointment and add-to-calendar page variants.
  These page variants and populated guest history were not reviewed.
- **Not exercised:** Appointment viewing/join-meeting links, editable custom
  management pages, populated logged-out history, staff permissions and
  pagination.

## Follow-up coverage checklist

- [ ] Revisit every editor, modal, row action and validation state; save changes
      and verify persistence after reload.
- [ ] Exercise anonymous, logged-in client, staff and administrator journeys;
      check responsive layouts, keyboard use and screen-reader labels.
- [ ] Test scheduling boundaries, timezone/DST transitions, overlapping requests,
      buffers, overrides, recurring schedule changes and slot release.
- [ ] Test manual approval, pending/expiry, all cancellation and rescheduling
      cutoffs, invalid links and appointment-history states.
- [ ] Verify automatic cron timing and retries, other notification and template
      variants, and real provider delivery. A local mail sink, preview, selected
      manually executed jobs and failure handling were exercised below.
- [ ] Review add-on catalogue after consent and test installed add-ons, paid
      orders, packages, group services, payments, SMS and integrations in
      dedicated test accounts.
- [ ] Compare other supported WordPress/PHP versions and themes; investigate
      console warnings separately. The observed setup is only one environment.

## Database behaviour by action

### How to read this section

The table prefix in this installation is `wp_`; other sites can use a different
WordPress prefix. For example, `wp_wappo_appointments` means the site's
WordPress prefix followed by `wappo_appointments`. Most plugin `options` and
calendar `availability` columns are JSON-encoded model attributes;
`wp_options.option_value` and `wp_usermeta.meta_value` can instead contain
WordPress-serialized values. The IDs and timestamps below are examples from
this disposable installation, not fixed identifiers.

- **DB observed**: compared all plugin data tables plus WordPress options,
  posts, postmeta, users and usermeta immediately before and after the action.
  Async jobs and WP-Cron can change data independently between snapshots.
  An unchanged column in a snapshot does not prove it was never written.
- **Code path**: read from the current PHP source, but not separately tested
  for that action or configuration. Hooks, add-ons, old database versions and
  errors can change the outcome.
- **Unknown**: not enough evidence yet to specify the database effect.
- Cache/transient and queue entries are implementation details, not durable
  business records; do not assume the same number or IDs across sites.
  Appointment keys, customer data, job payloads, and connection credentials
  must not be copied into review documents or shared logs.

### Database entities and relationships

| Table | Role |
| --- | --- |
| `wp_wappo_appointments` | Appointment start/end, status, client, service, location and staff references, edit key and options. `status=0` is awaiting confirmation; `status=1` is confirmed. |
| `wp_wappo_clients` | Client email, name, options (including timezone/phone when present), and soft-deletion timestamp. |
| `wp_wappo_calendars` | Staff calendar, associated WordPress user, options (timezone, recurring availability and horizon), generated availability, status and soft-deletion timestamp. |
| `wp_wappo_calendar_service` | Calendar-to-service assignments. |
| `wp_wappo_services` | Services; durations, booking fields and other settings are in `options`. Services are soft-deleted. |
| `wp_wappo_locations` | Delivery modalities and their type-specific options, including address, phone countries or video provider. Locations are soft-deleted. |
| `wp_wappo_service_location` | Service-to-delivery-modality assignments. |
| `wp_wappo_statuses` | Extra free/busy periods and imported calendar events, with source, muted, recurrence and staff fields. This is separate from appointment `status`. |
| `wp_wappo_reminders` | Email/SMS template subject, event, type, publication state and message/timing options. |
| `wp_wappo_jobs`, `wp_wappo_failed_jobs` | Pending work and failures; jobs may be inserted, processed, retried or removed asynchronously. |
| `wp_wappo_orders`, `wp_wappo_order_price`, `wp_wappo_prices` | Orders, order line items/appointment links, and prices. Paid/add-on paths need separate testing. |
| `wp_wappo_logs`, `wp_wappo_migrations` | Plugin logs and applied migration records. |
| `wp_options` | Site-level plugin settings, widget settings, wizard/install flags and transients. For example `wappointment_settings` and `wappointment_widget_settings`; transients use their own names. |
| `wp_usermeta`, `wp_users` | WordPress users and per-user options/preferences; legacy staff settings also use user options. |
| `wp_posts`, `wp_postmeta` | WordPress booking and appointment-management pages and their metadata. |

### Initial installation and wizard

1. **Start installation — code path.** The wizard's first step runs the
   installation process: migrations create plugin tables and record migration
   state, and the plugin creates its appointment-management custom post if
   needed. Installation and wizard progress are stored in prefixed WordPress
   options. Completion saves global settings such as the active staff ID,
   notification email and welcome flag. This was not captured using
   before/after snapshots on a fresh database.
2. **Save weekly availability — code path.** Creating a calendar inserts
   `wp_wappo_calendars`; saving an existing one updates its `name` and
   `options`, including `timezone`, `regav` and `avb` (booking horizon).
   Generated availability is recalculated and saved in `availability`. A new
   calendar also syncs default service assignments through
   `wp_wappo_calendar_service`. If a new WordPress account is created, its
   WordPress user records are additional effects that need separate testing.
3. **Save first service — code path.** The wizard updates the selected default
   `wp_wappo_locations` options, creates or updates `wp_wappo_services`,
   synchronizes `wp_wappo_service_location` and the first calendar's
   `wp_wappo_calendar_service` assignments. If reminders have not been seeded,
   it creates default `wp_wappo_reminders` and saves a flag.
4. **Create booking page / finish — code path.** WordPress creates a page in
   `wp_posts` with the widget shortcode; the wizard saves its ID as
   `booking_page` within `wappointment_settings`, and saves wizard progress.
   The management page is a separate custom post containing
   `[wappointment_page]`. Individual WordPress post metadata writes depend on
   the page creation route.

Sources: [WizardController](app/Controllers/WizardController.php),
[installation process](app/Installation/Process.php),
[first-service controller](app/Controllers/ServiceController.php),
[calendar service](app/Services/Calendars.php) and
[management page](app/WP/CustomPage.php).

### Frontend: book, approve, reschedule and cancel

#### Open form and choose a slot

- **DB observed:** Opening the generated page, opening the popup, selecting a
  slot and entering client fields did not change a plugin data row before
  Confirm. One WP-Cron transient changed during this interval, which is not
  evidence of a booking write.
- **DB observed:** In a separate test, selecting a slot, entering an invalid
  email and attempting the disabled Confirm control produced no database
  differences in the tracked tables. This tests frontend validation only, not a
  server-side rejection.
- **Code path:** Availability is derived from recurring staff availability,
  free/busy statuses and existing pending/confirmed appointments. It can be
  regenerated or cached, so a page request is not guaranteed to be globally
  write-free.

#### Confirm a free booking, automatic approval

1. **DB observed:** A previously unknown email inserted one
   `wp_wappo_clients` row containing the submitted name/email and client
   options.
2. **DB observed:** One `wp_wappo_appointments` row was inserted with
   `status=1`, an edit key and references to that client, calendar, service and
   location. The selected 09:00 Europe/Brussels slot was stored as
   `2026-11-23 08:00:00`-`09:00:00` UTC.
3. **DB observed:** The calendar row's `availability` and `updated_at` changed;
   the availability transient was replaced. Five new queue rows appeared
   (two `api` and three `client` in this run, including a scheduled client
   reminder). No order or order line was created for this free booking.
4. **Code path:** The client is looked up by email, including soft-deleted
   clients. An existing row may be restored and updated instead of inserted.
   This client save occurs before the active-booking limit and slot checks:
   a rejected booking is **not** necessarily a no-write operation. Exact
   validation/error effects require dedicated testing.
   **DB observed:** Booking with the email of the client soft-deleted in the
   follow-up test updated that same row's `deleted_at`, name and `updated_at`,
   restoring it rather than inserting another client. It also inserted a new
   appointment, updated availability and added five queue jobs in that run.
   The test appointment was subsequently cancelled.
5. **Code path:** Paid services with an enabled payment method can create or
   reuse a pending order and add an order line, unless another flow such as
   an add-on or package code handles it. This was not tested.

#### Submit for manual approval, then approve

1. **DB observed:** After changing approval mode to Manual, booking using the
   existing test email updated the client's name, inserted an appointment with
   `status=0`, regenerated calendar availability and added three queue rows.
   A pending appointment therefore occupied availability in this test.
2. **DB observed:** Admin Calendar > Confirm > Confirm updated the *same*
   appointment from `status=0` to `status=1` and changed `updated_at`. Four
   queue rows were inserted. No order was involved.
3. **Code path:** Automatic approval and manual approval select the initial
   appointment status; an active paid flow also starts pending. Confirmation
   dispatches confirmation-related work. Queue insertion is not proof that an
   email was delivered.

#### Reschedule an existing confirmed booking

1. **DB observed:** Selecting a new slot and confirming updated the same
   appointment's `start_at`, `end_at`, `options` and `updated_at`. In the test,
   UTC changed from 08:00-09:00 to 09:00-10:00; the browser displayed the new
   time as 10:00 Europe/Brussels.
2. **DB observed:** Calendar availability changed, the availability transient
   was replaced, the previously scheduled client reminder job was deleted,
   and three jobs were inserted. The client row did not change in that
   snapshot.
3. **Code path:** The appointment's sequence in `options` is incremented and
   reschedule notifications are dispatched. Admin rescheduling uses the same
   service with a different authorization path. Other queued jobs may process
   between snapshots.

#### Cancel a confirmed booking

1. **DB observed:** Confirming cancellation **deleted the appointment row**;
   the client row remained. It did not merely change the appointment's status.
2. **DB observed:** Calendar availability changed, the availability transient
   was replaced and three jobs were inserted. The scheduled appointment
   reminder no longer existed after the action. An `api` job referencing the
   former appointment ID remained; queued job references are not proof that the
   appointment row still exists.
3. **Code path:** Cancellation dispatches notifications, clears linked
   `wp_wappo_order_price.appointment_id` for the non-WooCommerce path, deletes
   the appointment when permitted, and regenerates availability. Group,
   locked, paid and add-on paths can differ. Cancellation alone did not delete
   the client in the observed free single-appointment case.
4. **DB observed:** Reloading the cancellation link after cancelling a
   separate test booking returned “Can't find appointment” and a browser
   console HTTP 500; no tracked table differences appeared in that snapshot.
   This is a link-revisit test, not a simultaneous or repeated API submission.

Sources: [client booking service](app/Services/Client.php),
[appointment lifecycle](app/Services/AppointmentNew.php),
[appointment model](app/Models/Appointment.php),
[availability regeneration](app/Services/Availability.php) and
[queue](app/Services/Queue.php).

### Admin: Calendar

| Action | Database flow |
| --- | --- |
| Open calendar, change week, inspect an appointment | **Code path:** Reads appointments, statuses and availability. Calendar event requests can also save display preferences to a WordPress user option; normal WP-Cron/cache activity may write independently. No blanket “read-only” guarantee. |
| Change display preferences | **DB observed:** Changing the grid interval 60 to 30 minutes and saving updated `wp_usermeta.meta_value` for `wp_wappointment_preferences`. The selection persisted after reload; restoring 60 returned the tracked row to its original value. **Code path:** Hours and colors use the same user preference; WordPress may use a different site prefix. |
| Add extra free or busy time | **DB observed:** Using the calendar selection API, each confirmed action inserted `wp_wappo_statuses` with staff ID and UTC start/end: `type=0` for free and `type=1` for busy in these tests. Each also updated `wp_wappo_calendars.availability` and `updated_at`, and replaced a transient. The Saturday free block added one slot; the weekday busy block removed the overlapping slot. Drag selection itself was not tested. |
| Delete a free/busy block | **DB observed:** After confirming deletion of each locally created block, the status row was hard-deleted, calendar availability and `updated_at` changed, and a transient was replaced. **Code path:** A status with an external `source` is instead updated to `muted=1`; that case was not tested. |
| Book on a client's behalf | **DB observed:** From a programmatically selected range, Confirm Booking inserted a new client and a `status=1` appointment, updated calendar availability, inserted five jobs and replaced a transient; no order or order-price row was inserted for the free service. The booking was later cancelled through its history link. **Code path:** Admin bookings force confirmation and skip normal paid-order creation in the core path; paid and other validation cases remain untested. |
| Approve / reschedule / cancel appointment | See the measured lifecycle above. Admin cancellation and rescheduling have separate permissions and can affect recurring or add-on bookings differently. |

Sources: [events controller](app/Controllers/EventsController.php),
[status service](app/Services/Status.php),
[preferences](app/Services/Preferences.php).

### Admin: Clients and Orders

| Action | Database flow |
| --- | --- |
| List/search clients | **Code path:** Queries `wp_wappo_clients`; staff access is filtered against appointments. Changing the per-page value can save a per-user setting in `wp_usermeta`. Search itself is not specified as a client write. |
| Edit client | **DB observed:** Changing a test client's name and saving updated `wp_wappo_clients.name`, `options` and `updated_at`. The editor also saved options although only the name was intentionally changed. **Code path:** Client lookup can find or create by email and merge options. |
| Delete client | **DB observed:** Confirming deletion updated that client's `deleted_at` and `updated_at`, rather than deleting the row. The client disappeared from the list after reload; a subsequent booking with the same email restored that row. Test links and other restoration paths separately. |
| Change client results per page | **DB observed:** Switching 10 to 20 updated the `wp_usermeta` row with meta key `wp_wappointment_settings` for this WordPress user. Switching back to 10 restored the displayed choice, including after reload. Other installations can use another prefix. |
| Add/edit custom fields | **Unknown:** The observed button was gated by a paid add-on; its tables and writes were not reviewed. |
| List orders | **Code path:** Reads orders and related records; payment/add-on-specific listing behaviour remains untested. |
| Pay on site / mark paid / cancel / refund | **Code path, untested:** Core order states are pending `0`, awaiting `1`, paid `2`, cancelled `-1`, refunded `-2`. Awaiting on-site payment can update client `options.owes`; paid/refund actions update order state/timestamps and cancellation/refund can unlink or cancel associated appointments. External processors and WooCommerce can add different records and side effects. |

Sources: [clients controller](app/Controllers/ClientController.php),
[client service](app/Services/Client.php), [order model](app/Models/Order.php)
and [order service](app/Services/Order.php).

### Admin: Settings

| Action | Database flow |
| --- | --- |
| Edit calendar name | **DB observed:** Saving a changed name updated `wp_wappo_calendars.name` and `updated_at`; cache/transient rows were also replaced. The original name was restored afterward. |
| Save staff schedule/timezone | **Code path:** Updates `wp_wappo_calendars.options` (`regav`, `avb`, `timezone`, avatar fields) and regenerates `availability`; a new staff calendar inserts a row and default service pivots. |
| Assign services | **DB observed:** Adding the newly created test service to the existing calendar inserted a `wp_wappo_calendar_service` row and replaced cache/transient rows. The staff row displayed both services after saving. **Code path:** Saving synchronizes assignments; removal was not independently measured. |
| Enable/disable, reorder, delete calendar | **Code path:** Updates calendar status or sorting; deletion clears `account_key`, adjusts other sorting values and soft-deletes the calendar. Do not assume WordPress user deletion or pivot cleanup without testing. |
| Connect/disconnect `.ICS` | **Code path, untested:** URL and calendar logs are stored in calendar `options`. Disconnect deletes imported `wp_wappo_statuses` for that source/staff and refreshes availability; sync can change imported statuses. Legacy installations use user options instead. |
| Connect external account / refresh | **Unknown:** Requires the external service and potentially add-on-specific persistence; do not assume connection or remote deletion occurred. |
| Create/edit a service | **DB observed:** Saving a free service without a selected modality returned an error with no changes in that snapshot. Selecting the built-in address modality and saving inserted a `wp_wappo_services` row and a `wp_wappo_service_location` row, updated the existing service's sorting and timestamps, and replaced transient rows. No staff assignment or price row was created in that snapshot. Editing the test service's name updated its `name` and `updated_at` and replaced transients. **Code path:** Sellable durations may also create/update `wp_wappo_prices`; add-ons can alter the flow. |
| Reorder/delete a service | **DB observed:** Confirming deletion set the test service's `deleted_at` and `updated_at` and changed the original service's sorting/timestamp. The test service's calendar and location pivot rows remained in the database, although it no longer appeared on the staff row after reload. No prices existed for the test service; price cleanup and standalone reordering remain untested. |
| Create/edit/delete modality | **DB observed:** Saving a temporary name for the built-in address modality updated `wp_wappo_locations.name`, `options` and `updated_at`. Restoring the name retained extra empty option fields serialized by the editor; the original address remained. Create opened a premium prompt and was not completed. **Code path:** Location deletion is soft; built-in IDs below 5 are protected by the delete controller. |
| Save confirmation/reminder template | **DB observed:** Changing the confirmation subject and saving updated `wp_wappo_reminders.subject` and `options`; the original subject was restored. Saving a new email reminder inserted a published row, including its type, event, subject, body and timing options; the UI showed one day before. It remained visible after reload. **Code path:** A supplied header image can also update global `email_logo`. |
| Publish/unpublish, duplicate or delete a reminder | **DB observed:** Unpublish and republish each updated the new row's `published` column. Duplicate opened a prefilled editor without a tracked database change; changing its subject and saving inserted a separate published reminder row. Both rows persisted after reload. Confirming deletion hard-deleted the duplicate row; the original test reminder was also deleted afterward. System templates had disabled delete controls in this installation. |
| Send preview / configure mail | **DB observed:** Send Preview reported success and the local sink captured the confirmation subject; the snapshot showed only a WordPress cron transient update, with no reminder or queue change. This proves local sink delivery only. **Code path:** A successful mail-configuration test saves `mail_config` and `mail_status` in `wappointment_settings`; credentials can be present in stored settings. Configuration was not tested. |
| Save appearance | **DB observed:** A first automated Save inserted `wp_options.wappointment_widget_settings` and reported success, but an attempted text edit did not appear in the stored value or after reload. A second attempt likewise did not persist the text. Recheck with ordinary visible-browser interaction; this does not establish that normal user edits fail. **Code path:** Widget customization uses this option. Shortcode generation/copy is not itself a confirmed save; page creation/editing uses WordPress post storage. |
| Toggle advanced setting | **DB observed:** Toggling Force user account's email updated `wp_options.option_value` for `wappointment_settings`; the original value was restored. **Code path:** Other global settings generally use this same serialized option, but particular settings may also trigger jobs, role or cache effects. |
| Per-user screen options | **Code path:** Some plugin preferences and per-page settings are saved via WordPress user options in `wp_usermeta`; exact meta key depends on WordPress's site prefix/global option handling. |

Sources: [calendar controller](app/Controllers/CalendarsController.php),
[services](app/Services/Services.php), [locations](app/Services/Location.php),
[reminders](app/Services/Reminder.php),
[settings](app/Services/Settings.php) and
[widget settings](app/Services/WidgetSettings.php).

### Email and queue execution

The following is a controlled local-sink test, not a test of real email delivery
or of WP-Cron's execution times. The disposable site kept its `wpmail`
transport; a review-only `phpmailer_init` hook redirected it to MailHog.

1. **DB observed:** A confirmed free booking created two API jobs, an
   `AppointmentEmailConfirmed` client job, an `AppointmentEmailReminder` job
   linked to the appointment, and an `AdminEmailNewAppointment` job. In this
   run the immediate notification jobs had a null `appointment_id`; job counts
   and associations should not be assumed identical for other flows.
2. **DB observed:** Executing the confirmation job individually deleted its
   queue row and MailHog captured the confirmation. Executing the reminder
   individually deleted its row and captured the reminder. The reminder was
   run **before** its scheduled time, so this does not verify its timing.
3. **DB observed:** With MailHog stopped, executing the admin notification
   failed and left the job in `wp_wappo_jobs` with updated `attempts` and
   `available_at`. After restarting the sink, individually running that job
   again deleted it and captured the admin notification.
4. **DB observed:** Cancelling the booking created client cancellation, admin
   cancellation and API jobs. With the sink stopped, three individual runs of
   the client cancellation job removed it from `wp_wappo_jobs` and inserted
   a `wp_wappo_failed_jobs` record. The sink was restarted afterward.
5. **Code path:** The queue sets a 120-second delay after a failure and moves a
   job to failed jobs at three failures. The individual `loadAndRun` calls
   bypass normal availability timing; neither real retry spacing nor automatic
   cron processing was verified. The site's minute, five-minute, hourly and
   daily Wappointment WP-Cron hooks were registered. Other queued test jobs and
   the intentionally failed record remain in the disposable database.

Source: [queue](app/Services/Queue.php).

### Admin: Addons and Help; other frontend screens

- **Addons:** The consent prompt was viewed, not confirmed. Installation,
  activation, licensing and external connection database effects are unknown.
- **Help:** The form was not submitted; diagnostics, external transmission and
  any local logs/options remain unknown.
- **Appointment history:** **DB observed:** Viewing the populated client and
  staff history tables did not change tracked plugin rows; one transient was
  replaced and the WordPress cron option also changed in one snapshot. An
  anonymous HTTP request to the empty page showed two “No appointments found.”
  messages and no tracked database changes. Guest history with appointments
  present, permissions and pagination need separate testing.
- **Appointment view / add to calendar:** Primarily reads appointment and
  client data in the inspected flows; background WordPress/plugin jobs may
  still write. Calendar export and add-on-specific data were not individually
  snapshot-tested.

### Limited anonymous access checks

- **Exercised:** An anonymous request to the Settings admin page redirected
  to WordPress login. Anonymous GET requests to the `services` and `reminder`
  admin REST routes and a POST with an empty JSON object to the `reminder`
  route returned HTTP 401 `rest_forbidden`; the snapshot across these requests
  and the ping requests below showed no tracked database changes.
- **Exercised:** Anonymous GET of the public `availability` REST route returned
  HTTP 200 with staff, service and availability data, and `wpauth=false`.
  This separate request was not individually snapshot-tested.
- **Observed detail to review:** Anonymous requests to both `ping` and
  `pingAdmin` returned HTTP 500 `rest_invalid_handler` in this environment.
  This is an observation of those requests, not a conclusion about all routes
  or WordPress versions.
- These checks do not replace authenticated subscriber, client, staff or
  manager permission tests, nor do they cover all methods and endpoints.

### Remaining database verification

- [ ] Snapshot a genuinely fresh database at each wizard step, including user,
      page, migration and reminder creation.
- [ ] Measure imported-block muting; staff/service/
      modality CRUD, assignments and soft-delete/restore. Basic service
      create/edit/delete, staff assignment, and built-in modality edit are
      measured above, as are local free/busy block creation and deletion;
      removals, restoration and the other variants remain.
- [ ] Test rejected/duplicate bookings, race conditions and automatic expiry;
      explicitly check for partial writes. Individual queue success and failure
      were tested with local mail, but automatic execution and retry timing were not.
- [ ] Exercise paid/order/refund, external calendar, real email/SMS, permissions
      and each installed add-on in isolated test accounts; capture the data they
      add, modify and remove.
- [ ] Verify each display preference, page editor and history variant rather
      than assuming navigation is always read-only.
