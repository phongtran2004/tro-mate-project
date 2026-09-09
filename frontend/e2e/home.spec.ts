import { test, expect } from '@playwright/test';

test.describe('Home Page', () => {
  test('should load the home page and have correct title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Trọ Mate/);
  });
});
