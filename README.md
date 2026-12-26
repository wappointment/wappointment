# Appointment Bookings for WordPress
![Appointment Bookings WordPress](https://ps.w.org/wappointment/assets/banner-1544x500.gif)

**Appointment booking calendar** for personal coaches, teachers, therapists and service professionals of all kind.
Get booked 24/7 with the most **intuitive booking form**.

Convert visitors into customers with a simple call to action.

The perfect [Calendly alternative for WordPress](https://wappointment.com).

[![Watch the video](https://cdn.wappointment.com/images/play-explainer-bg.jpg)](https://www.youtube.com/watch?v=jUkiyejbuzg)

Try the [demo of the booking calendar](https://demo.wappointment.com)

## Scheduling system headache free


### Provide your appointments the way you like
* as a video Meeting over Zoom, GoogleMeet, Jitsi or Skype
* over the Phone
* or at your office


### Sync bookings with Google Calendar
* Setup a 2-way sync quickly with Google Calendar
* 1-way sync is available with any .ICS Calendar, Microsoft Outlook, Apple Ical, etc ...


### Avoid Double Bookings 
Keep your availability updated using our powerful centralized system. 
Your availability gets refreshed whenever something changes in your schedule: 

* when a new client books you
* when a client cancels his appointment
* when you manually create new time slots during which you are busy or free 
* when a new event gets created on your synched personal calendar (Google Calendar, Apple iCal, Outlook Calendar)


## Simplify your Booking Process
Our **user friendly booking form** gives your clients a quick overview of your availability, making the booking process a breeze.


### Reduce No-Shows
Your clients receive **appointment confirmations and reminders**. 
Quickly define when and how many of them do they receive (1 day before appointment, 1 hour before appointment).


### Make it simple for your customers
* Clients book you within seconds, from their mobile phone, tablet or desktop computer
* The available booking slots are displayed in your client's timezone, no more confusion for your international clients
* Clients receive a confirmation and as many reminders as you wish
* Clients can easily save your appointment to their personal calendar


### Manage your schedule simply
* Unlimited bookings
* User-friendly and intuitive interfaces with no coding involved


### Availability Setup 
* Set your recurrent availability within seconds
* Set your punctual availability and block your non-bookable time (non working days and hours, busy times, holidays, etc) in just few clicks
* Select the timezone from which you operate


### Appointments Settings
* Set the duration of your meeting 5 min, 10 min, 15 min , 60 min etc ...
* Set the appointments' approval mode: automatic or manual 
* Set how far in advance an appointment can be booked 
* Allow clients to cancel and reschedule appointments
* Book an appointment on behalf of your customer
* Connect your personal calendar to the booking system and automatically block times during which you are busy
* Change the date and time format 

### Customizing the appearance
* Quickly customize colors and texts for your booking form 
* 4-steps booking process, each step is fully editable

### Appointments' Confirmations Reminders and Notifications
* Receive email notifications when clients book, reschedule or cancel an appointment
* Receive daily and weekly notifications
* Customize and personalize your confirmations and reminders sent to your clients

### Advanced options for edge use-cases
* Limit/Maximum active bookings per client
* Force user account's email for logged in users
* Open new slots in new day at a specific time e.g." new slots everyday at 11pm"

### Have a Question? 
Our plugin is free, and easy to install. Try it first :)
And for any question or doubt, you can reach us:

* Straight from the plugin in *Wappointment > Help*
* Here on the [WordPress' forum](https://wordpress.org/support/plugin/wappointment/) 
* From our contact page on [wappointment.com](https://wappointment.com/support?utm_source=wp-repo&utm_medium=link&utm_campaign=readme).


## Playwright integration tests

### Disposable Docker site

The Docker suite starts a fresh local WordPress 6.4 and MariaDB site and runs
these sections in order:

1. Install WordPress, activate Wappointment, and complete the setup wizard.
2. Book a free appointment as a guest, including on a mobile viewport.
3. Reschedule and cancel appointments, checking that a cancelled slot reopens.

Install the JavaScript dependencies and Chromium, and build the plugin assets
in `dist/` before running the suite. Rebuild the assets after frontend changes.
Docker with Compose v2 must be running; the first run also downloads container
images and the Composer dependencies from `composer.lock`.

```bash
npm install
npx playwright install chromium
npm run build
npm run test:docker
```

The runner binds WordPress to `127.0.0.1:8889` by default. To use another free
port, run `WAPPOINTMENT_DOCKER_PORT=8890 npm run test:docker`. Each run uses a
uniquely named Compose project and removes its containers and volumes when it
finishes, including on test failure. It mounts the working tree read-only and
installs PHP dependencies into a separate volume. WordPress outgoing HTTP and
mail are disabled; the Playwright browser also blocks external requests. This
is a test fixture, not a general-purpose network firewall.

To inspect a site manually, start a separate named fixture:

```bash
docker compose -p wappointment-playwright -f tests/Integration/docker/compose.yml up -d --build --wait
npx playwright test -c playwright.docker.config.js
```

The setup tests require a fresh database. To remove that manual fixture and its
test data, run:

```bash
docker compose -p wappointment-playwright -f tests/Integration/docker/compose.yml down --volumes
```

The manual site's test-only administrator credentials are defined in the setup
spec. Traces and screenshots can contain session data and are stored under the
ignored `test-results/` directory.

### Existing-site integration suite

The Playwright suite exercises the booking widget, public availability and validation,
appointment lifecycle, and administrator calendar/settings pages. It is intended for a
dedicated test installation, not production.

```bash
npm install
npx playwright install chromium
npm run test:integration
```

By default the tests use `https://wpgit.lndo.site` and `/booking-page/`. Set
`WAPPOINTMENT_BASE_URL` and `WAPPOINTMENT_BOOKING_PATH` to use another test site.
The current UI tests expect an English booking widget with a service named
`Consultation`; override the latter with `WAPPOINTMENT_SERVICE_NAME`. Backend
tests need an assigned, non-group free service with available times at least seven
days ahead; use `WAPPOINTMENT_FREE_SERVICE_ID` to select one.

Set `WAPPOINTMENT_ADMIN_USER` and `WAPPOINTMENT_ADMIN_PASSWORD` in your environment
to run the administrator test. Never commit credentials. Set
`WAPPOINTMENT_ALLOW_MUTATIONS=1` to also run the booking lifecycle and frontend
submission tests. The UI test uses the free service named `GET` by default; set
`WAPPOINTMENT_UI_FREE_SERVICE_NAME` to change it. These tests create clients using
`example.test` addresses, book and reschedule appointments, and then cancel their
appointments even when an assertion fails. The client records and
notifications may remain; review the test site's mail configuration and clean up
test clients separately. If the run is interrupted, cleanup may need to be done
manually. Playwright traces and screenshots can contain sensitive session data and
are saved under the ignored `test-results/` directory.

The suite currently covers free bookings; it does not yet verify paid checkout,
on-site payment confirmation, reminders, or external calendar integrations.

## Frequently Asked Questions 

= Can I change text and colors of the booking form? =

You can change all the texts, colors and few other parameters of each step of the booking process. We plan on adding several templates in the future, meanwhile simply use css to make it exactly the way you want.

= Can I set time limits for cancelling and rescheduling appointments? =

You can configure when clients can cancel and reschedule their appointments in the settings page *Wappointment > Settings > General* 

= Can I sync multiple calendars besides of my Google calendar? =

Sure you can, we allow up to 4 calendars in the ics format to be synched from. It can be personal calendar(Google, Outlook, iCal, etc..) or from external applications handling part of your schedule

= How often my Google calendar is being checked for sync? =

Every 5 minutes we download your calendar and check for changes, we don't do it more often as it could be a heavy task depending on how big is your calendar.

= Why do reminders go out late sometimes? =

It depends on your website's configuration. The most reliable solution is to setup a cron task manually on your server(check your host's documentation) and disable WP cron (DISABLE_WP_CRON)

= Why does nobody receive my confirmations or reminders emails? =

Your emails most likely go straight to SPAM or don't event reach your inbox. *Change the email sending method* in *Wappointment > Settings > Confirmations & Reminders* just go for the easy and reliable solution, [create a free account at SendGrid (100emails/day are free)](https://signup.sendgrid.com/) and configure Wappointment with the *SendGrid API*

= I need 10 minutes to prepare between 2 appointments, how do I proceed? =

You can set buffer time for that particular case, you can define it in the *Wappointment > Settings > Advanced*. When someone books you, you will become unavailable during the time of the appointment + buffer time


## Installation 


### Minimum Requirements 

* WordPress 5.5(or greater)
* PHP version 7.0(or greater)
* MySQL version 5.6(or greater) or MariaDB 10.0(or greater)

Always keep your softwares updated.
It requires work on your end but keeps your site safe and optimized.


## Screenshots 

### 1. Booking an appointment on mobile phone
![Mobile appointment booking form](https://ps.w.org/wappointment/assets/screenshot-1.gif)

### 2. Viewing appointment and changing quickly availability
![Admin Calendar schedule management](https://ps.w.org/wappointment/assets/screenshot-2.gif)

### 3. Receiving branded email reminders on mobile phone
![Appointment email reminders on mobile phone](https://ps.w.org/wappointment/assets/screenshot-3.gif)

### 4. Editing booking widget's style through simple interfaces
![Booking form editor](https://ps.w.org/wappointment/assets/screenshot-4.gif)

### 5. Weekly Availability. First step of our initial setup wizard, simply drag and drop your recurrent availability.
![Weekly availability](https://ps.w.org/wappointment/assets/screenshot-5.jpg)

### 6. Service Setup. Describe the appointment and how you provide it: By Phone, By Skype or At a location.
![Service Setup](https://ps.w.org/wappointment/assets/screenshot-6.jpg)
