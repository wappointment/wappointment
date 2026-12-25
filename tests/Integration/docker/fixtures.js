const { test: base, expect } = require('@playwright/test');

const test = base.extend({
    page: async ({ page, baseURL }, use) => {
        const origin = new URL(baseURL).origin;
        await page.route('**/*', (route) => {
            if (new URL(route.request().url()).origin === origin) return route.continue();
            return route.abort('blockedbyclient');
        });
        await use(page);
    },
});

module.exports = { test, expect };