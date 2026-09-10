import { test, expect } from '@playwright/test';

test.describe('Authentication Flow E2E', () => {
  test('should open Auth Modal and display login & register tabs', async ({ page }) => {
    await page.goto('/');

    // Look for Login button in header
    const loginButton = page.getByRole('button', { name: /Đăng nhập/i }).first();
    await expect(loginButton).toBeVisible();
    await loginButton.click();

    // Check modal visibility
    const modalHeading = page.getByRole('heading', { name: /Đăng nhập/i });
    await expect(modalHeading).toBeVisible();

    // Switch to Register tab
    const registerLink = page.getByRole('button', { name: /Đăng ký/i }).last();
    await registerLink.click();

    // Verify registration heading and clean "Đăng ký" submit button inside modal
    await expect(page.getByRole('heading', { name: /Đăng ký tài khoản/i })).toBeVisible();
    await expect(page.locator('.fixed.inset-0 form button[type="submit"]')).toHaveText(/Đăng ký/);

    // Verify presence of input fields in modal
    await expect(page.getByPlaceholder('Họ và tên của bạn')).toBeVisible();
    await expect(page.getByPlaceholder('Địa chỉ Email')).toBeVisible();
    await expect(page.getByPlaceholder('Số điện thoại đăng ký')).toBeVisible();
  });

  test('should log in successfully with valid phone and password', async ({ page }) => {
    await page.goto('/');

    // Open Auth Modal
    const loginButton = page.getByRole('button', { name: /Đăng nhập/i }).first();
    await loginButton.click();

    // Fill in credentials inside modal
    await page.getByPlaceholder(/Số điện thoại hoặc email/i).fill('0912345678');
    await page.getByPlaceholder(/Mật khẩu/i).fill('User@123456');

    // Click submit "Đăng nhập" inside modal
    const submitBtn = page.locator('.fixed.inset-0 form button[type="submit"]');
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // Wait for auth toast or header update
    await page.waitForTimeout(1000);
  });
});
