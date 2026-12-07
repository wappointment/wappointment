<?php
declare(strict_types=1);

namespace Wappointment\Repositories;

class SetupRepository
{
    private const OPTION = 'wappointment_v3_setup';
    private const CALENDAR_RESOURCES_OPTION = 'wappointment_calendar_resources_initialized';
    private const PAGE_META = '_wappointment_v3_setup_page';

    public function load(): array
    {
        $state = get_option(self::OPTION, []);
        if (!is_array($state)) {
            throw new \RuntimeException('The setup data is invalid.');
        }
        return $state;
    }

    public function calendarResourcesInitialized(): bool
    {
        return (bool) get_option(self::CALENDAR_RESOURCES_OPTION, false);
    }

    public function markCalendarResourcesInitialized(): void
    {
        update_option(self::CALENDAR_RESOURCES_OPTION, true, false);
    }

    public function isComplete(): bool
    {
        try {
            $state = $this->load();
        } catch (\RuntimeException $exception) {
            return false;
        }

        return (int) ($state['step'] ?? 0) >= 4;
    }

    public function save(array $state): void
    {
        update_option(self::OPTION, $state, false);
        if (get_option(self::OPTION) !== $state) {
            throw new \RuntimeException('Could not save setup progress.');
        }
    }

    public function defaults(): array
    {
        $user = wp_get_current_user();
        $week = [];
        foreach (['monday', 'tuesday', 'wednesday', 'thursday', 'friday'] as $day) {
            $week[$day] = [['start' => '08:00', 'end' => '12:00'], ['start' => '14:00', 'end' => '19:00']];
        }
        $week['saturday'] = [];
        $week['sunday'] = [];
        $timezone = wp_timezone_string();

        return [
            'step' => 0,
            'availability' => [
                'user_id' => (int) $user->ID,
                'name' => $user->display_name,
                'avatar' => '',
                'timezone' => in_array($timezone, timezone_identifiers_list(), true) ? $timezone : 'UTC',
                'horizon' => 60,
                'schedule' => $week,
            ],
            'service' => [
                'name' => '', 'duration' => 60, 'video' => false, 'provider' => '',
                'address_enabled' => false, 'address' => '', 'phone' => false,
                'countries' => '', 'require_phone' => false,
            ],
            'widget' => [
                'create_page' => true, 'page_title' => 'Booking', 'button_title' => 'Book now',
                'popup' => true, 'close_by_cross' => false, 'centered' => false,
                'open_calendar' => false, 'full_width' => false, 'week_view' => false,
                'staff_first' => false, 'random_staff' => false,
            ],
        ];
    }

    public function users(): array
    {
        return array_map(static fn($user) => [
            'id' => (int) $user->ID,
            'name' => $user->display_name,
            'email' => $user->user_email,
        ], get_users(['orderby' => 'display_name', 'fields' => ['ID', 'display_name', 'user_email']]));
    }

    public function userExists(int $id): bool
    {
        return $id > 0 && get_userdata($id) !== false;
    }

    public function createUser(string $email): int
    {
        if (!current_user_can('create_users')) {
            throw new \InvalidArgumentException('You do not have permission to create users.');
        }
        if (!is_email($email) || email_exists($email)) {
            throw new \InvalidArgumentException('Enter a valid email address that is not already registered.');
        }
        $id = wp_insert_user([
            'user_login' => $email,
            'user_email' => $email,
            'user_pass' => wp_generate_password(24),
            'role' => 'subscriber',
        ]);
        if (is_wp_error($id)) {
            throw new \RuntimeException($id->get_error_message());
        }
        return (int) $id;
    }

    public function createBookingPage(string $title, string $buttonTitle): int
    {
        $pages = get_posts([
            'post_type' => 'page',
            'post_status' => ['publish', 'draft', 'pending', 'private'],
            'numberposts' => 1,
            'meta_key' => self::PAGE_META,
            'meta_value' => '1',
            'fields' => 'ids',
        ]);
        if ($pages) {
            return (int) $pages[0];
        }
        // The v3 widget is not yet a booking implementation.
        $shortcode = '[wap_widget title="' . esc_attr($buttonTitle) . '" setup_pending="1"]';
        $id = wp_insert_post([
            'post_type' => 'page',
            'post_status' => 'publish',
            'post_title' => $title,
            'post_content' => $shortcode,
            'meta_input' => [self::PAGE_META => '1'],
        ], true);
        if (is_wp_error($id) || !$id) {
            throw new \RuntimeException(is_wp_error($id) ? $id->get_error_message() : 'Could not create the booking page.');
        }
        return (int) $id;
    }
}
