const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/Integration',
    testMatch: '**/*.playwright.spec.js',
    timeout: 30_000,
    fullyParallel: false,
    workers: 1,
    reporter: [['list']],
    use: {
        baseURL: process.env.WAPPOINTMENT_BASE_URL || 'https://wpgit.lndo.site',
        ignoreHTTPSErrors: true,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
});
