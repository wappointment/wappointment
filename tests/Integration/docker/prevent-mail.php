<?php

add_filter('pre_wp_mail', function () {
    return true;
});

add_filter('pre_http_request', function ($response, $args, $url) {
    if (strpos($url, 'playwright-fixture.ics') === false) {
        return $response;
    }

    $day = gmdate('Ymd', time() + 14 * DAY_IN_SECONDS);
    $calendar = implode("\r\n", [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Wappointment Playwright//EN',
        'BEGIN:VEVENT',
        'UID:playwright-fixture@wappointment.test',
        'DTSTART:' . $day . 'T100000Z',
        'DTEND:' . $day . 'T110000Z',
        'SUMMARY:Playwright imported busy time',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ]);

    return [
        'headers' => ['content-type' => 'text/calendar'],
        'body' => $calendar,
        'response' => ['code' => 200, 'message' => 'OK'],
        'cookies' => [],
        'filename' => null,
    ];
}, 10, 3);