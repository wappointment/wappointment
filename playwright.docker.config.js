const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/Integration/docker/specs',
    timeout: 60_000,
    workers: 1,
    fullyParallel: false,
    reporter: [['list']],
    projects: [
        { name: 'setup', testMatch: '01-setup.spec.js' },
        { name: 'frontend', testMatch: '02-booking.spec.js', dependencies: ['setup'] },
        { name: 'admin', testMatch: '03-feature-coverage.spec.js', dependencies: ['setup'] },
    ],
    use: {
        baseURL: process.env.WAPPOINTMENT_DOCKER_BASE_URL || 'http://127.0.0.1:8889',
        timezoneId: 'UTC',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
});