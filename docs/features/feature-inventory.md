# Wappointment free plugin feature inventory

Draft for review. Each checkbox represents a feature to review and later turn
into one or more observable behaviours and integration tests. An unchecked box
does not mean the feature is missing or broken.

This inventory covers the free plugin, with no paid add-ons active. It combines
source inspection with the earlier review in [behaviour.md](behaviour.md) and
the disposable WordPress site; inclusion does not mean every feature was
exercised. **External** means an optional external service is involved. Premium
capabilities are listed separately in [premium-features.md](premium-features.md).

## Frontend: Booking

- [ ] Display the booking widget in a popup or embedded in a page.
- [ ] Select a service and delivery location when more than one choice is
      available; automatically select a sole choice.
- [ ] Browse available dates and times, with month or week views and navigation.
- [ ] Display appointment times in the visitor's timezone.
- [ ] Enter booking details, including email, name and phone when configured.
- [ ] Validate booking details and allow navigation back to earlier steps.
- [ ] Submit a free appointment and show its confirmation and details.
- [ ] Offer calendar export or links after booking.
- [ ] Book a service configured for payment on site, when enabled.

## Frontend: Existing appointments

- [ ] View appointment details and applicable delivery or meeting information.
- [ ] Reschedule an appointment using its management link, subject to settings.
- [ ] Cancel an appointment using its management link, subject to settings.
- [ ] Display client and staff appointment histories using shortcodes.

## Installation and initial setup

- [ ] Activate the plugin and check the installation requirements and database
      connection.
- [ ] Start the setup wizard and navigate between its steps.
- [ ] Select an existing WordPress account or enter an email for a staff
      account; configure the staff name, avatar and timezone.
- [ ] Set the recurring weekly availability and booking horizon.
- [ ] Create an initial service with duration and video, address or phone
      delivery details; optionally require the client's phone number.
- [ ] Configure the booking widget and optionally create a booking page.
- [ ] Finish setup and open the admin calendar.
- [ ] Apply database migrations during installation and upgrades, including
      legacy-data migration where applicable.

## Admin: Calendar and appointments

- [ ] View the calendar by week, navigate dates, select staff and timezone,
      and see availability and free-slot counts.
- [ ] Open an appointment and inspect its client, service, duration, delivery
      location, date, time and status.
- [ ] Confirm a pending appointment, reschedule it or cancel it, subject to
      the current user's permissions.
- [ ] Book an appointment for a client from a selected calendar interval.
- [ ] Open extra availability or block busy time for a selected interval.
- [ ] Remove a manually created free/busy override; mute an imported event
      where applicable.
- [ ] Configure calendar display preferences, including visible hours, grid
      interval and colors.

## Admin: Clients

- [ ] List and search clients and change the results per page.
- [ ] View and edit client identity and contact information.
- [ ] Delete a client and restore a previously deleted client through a
      subsequent booking with the same email.
- [ ] Restrict client visibility and editing according to staff permissions.

## Admin: Staff and availability

- [ ] List, create, edit, reorder, enable/disable and delete staff calendars,
      subject to the free plugin's calendar limit.
- [ ] Associate a calendar with a WordPress account; edit its name, avatar,
      timezone, booking horizon and recurring weekly schedule.
- [ ] Assign and remove services for a staff member.
- [ ] Configure eligible WordPress roles and staff management permissions.
- [ ] Configure a staff member's advanced description fields, where enabled.
- [ ] Connect, refresh or disconnect a Wappointment.com account and connected
      integrations (**External**).
- [ ] Import an external calendar using an ICS URL; refresh, inspect or
      disconnect it (**External**).

## Admin: Services and delivery

- [ ] List, create, edit, reorder and delete one-to-one services,
      subject to service limits and feature availability.
- [ ] Configure service name, icon, description, duration, free/paid status,
      price, delivery modalities and booking fields.
- [ ] Configure built-in video, physical-address and phone modalities,
      including relevant video provider, address or accepted countries.

## Admin: Orders and payments

- [ ] Configure currency, tax and available payment methods.
- [ ] Configure pay-on-site and show the applicable payment step.
- [ ] List orders with client, items, totals, payment status and dates.
- [ ] Mark an eligible order as paid, cancel it or request a refund, with
      provider-specific behavior where applicable.
- [ ] Configure invoice/receipt data where supported.

## Admin: Email, SMS and notifications

- [ ] Configure the email sending method and send a test or preview email.
- [ ] Edit appointment confirmation, pending, rescheduling and cancellation
      message templates.
- [ ] Create, edit, publish/unpublish, duplicate and delete eligible email
      reminders, including their delivery timing.
- [ ] Edit message subject, content, styling, dynamic fields, links and
      conditional content.
- [ ] Translate notification templates when a supported multilingual
      integration is available (**External**, configuration-dependent).
- [ ] Configure administrator notifications and daily/weekly summaries.

## Admin: Appearance and placement

- [ ] Preview the booking form and customize text, colors and relevant steps.
- [ ] Create or open a booking page and insert the widget via shortcode or
      WordPress widget.
- [ ] Generate and copy a shortcode with its supported widget options.
- [ ] Configure button title, popup, close behavior, alignment, automatic open,
      calendar width, week view, staff-first and random-staff selection.
- [ ] Make the appointment-management page editable and customize its content.

## Admin: Advanced settings

- [ ] Set automatic or manual approval and booking lead time.
- [ ] Configure date/time formats, week start and whether it applies to the
      frontend, appointment buffer time and additional start intervals.
- [ ] Allow or disable cancellation and rescheduling, set their cutoffs and
      edit the associated page text.
- [ ] Limit active bookings per client, optionally per staff member; autofill
      logged-in users' details or require their account email.
- [ ] Configure the availability opening time, fluid availability and booking
      horizon.
- [ ] Control when video links become available and configure a private Jitsi
      server (**External**, when used).
- [ ] Configure handling of free ICS events, cache use/refresh and WordPress's
      native remote-request transport.
- [ ] Configure automatic expiry of pending unpaid appointments, when payment
      is active, and increase the allowed price range.
- [ ] Add a manager role, choose which WordPress roles can create calendars,
      and inspect health diagnostics.

## Background processing and integrations

- [ ] Regenerate and cache availability based on weekly schedules, overrides,
      imported events and existing appointments.
- [ ] Queue and process appointment messages, administrator notifications and
      reminder jobs, with retry and failed-job handling.
- [ ] Run scheduled tasks for queue processing, calendar synchronization,
      availability refresh and pending-payment cleanup through WordPress cron.
- [ ] Connect to Wappointment.com for supported Zoom, Google Meet and Google
      Calendar integrations (**External**).
- [ ] Generate calendar links and downloads for supported calendar clients;
      handle appointment view, reschedule, cancellation and calendar pages.

## WordPress integration, access and support

- [ ] Embed booking and appointment history using `[wap_widget]`,
      `[wap_history]`, `[wap_staff_history]` and `[wappointment_page]`.
- [ ] Control administration and REST operations using WordPress login,
      capabilities and staff permissions.
- [ ] Provide public availability, booking and appointment-management routes,
      alongside administrator and staff routes.
- [ ] Expose WordPress actions and filters for booking lifecycle and widget
      customization, plus frontend events for integrations.
- [ ] Open the add-on catalogue, authorize its external connection and manage
      licenses and add-on installation or activation (**External**).
- [ ] View help and submit a support request with optional diagnostic data
      (**External**).