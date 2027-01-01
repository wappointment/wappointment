import { test, expect } from '@playwright/test';

test('booking trigger uses the compact legacy appearance and remains keyboard accessible', async ({ page }) => {
  await page.setContent('<div class="wap-widget wap-legacy-view"><button class="wap-book-btn">Book now</button></div>');
  await page.addStyleTag({ path: 'resources/css/widget.css' });

  const button = page.getByRole('button', { name: 'Book now' });
  await expect(button).toHaveCSS('background-color', 'rgb(133, 87, 133)');
  await expect(button).toHaveCSS('font-weight', '400');
  expect((await button.boundingBox()).width).toBeLessThan(200);

  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');

  await button.hover();
  await expect(button).toHaveCSS('background-color', 'rgba(133, 87, 133, 0.9)');
});

test('booking trigger applies saved legacy appearance variables', async ({ page }) => {
  await page.setContent('<div class="wap-widget"><button class="wap-book-btn">Book now</button></div>');
  await page.addStyleTag({ path: 'resources/css/widget.css' });
  await page.addStyleTag({ content: '.wap-book-btn { --wap-book-rgb: 17, 34, 51; --wap-book-alpha: 0.5; --wap-book-color: #abcdef; --wap-book-size: 1.8em; --wap-book-weight: 700; }' });

  const button = page.getByRole('button', { name: 'Book now' });
  await expect(button).toHaveCSS('background-color', 'rgba(17, 34, 51, 0.5)');
  await expect(button).toHaveCSS('color', 'rgb(171, 205, 239)');
  await expect(button).toHaveCSS('font-weight', '700');
  await expect(button).toHaveCSS('font-size', '28.8px');
  await button.hover();
  await expect(button).toHaveCSS('background-color', 'rgba(17, 34, 51, 0.9)');
});
