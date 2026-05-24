import { test, expect } from '@playwright/test';

test.describe('Authentication Layout and DOM Verification', () => {
  
  test('should render the login page correctly', async ({ page }) => {
    // Navigate to Login page
    await page.goto('/login');

    // 1. Verify Page Title / Document DOM Metadata
    await expect(page).toHaveTitle(/a10/i);

    // 2. Verify AuthCard and Brand Header are present
    const headerTitle = page.locator('h1');
    await expect(headerTitle).toHaveText('Sign In');
    
    const subtitle = page.locator('p', { hasText: 'social football squad' });
    await expect(subtitle).toBeVisible();

    // 3. Verify Form Fields Exist and have proper accessibility bindings
    const usernameLabel = page.locator('label[for="login-identifier"]');
    await expect(usernameLabel).toHaveText('Username or Email');

    const usernameInput = page.locator('input#login-identifier');
    await expect(usernameInput).toBeVisible();
    await expect(usernameInput).toHaveAttribute('placeholder', 'manager10 or manager@a10.com');
    await expect(usernameInput).toHaveAttribute('autocomplete', 'username');

    const passwordLabel = page.locator('label[for="login-password"]');
    await expect(passwordLabel).toHaveText('Password');

    const passwordInput = page.locator('input#login-password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');

    // 4. Verify Password Visibility Toggle Button is accessible
    const toggleButton = page.locator('button[aria-label="Show password"]');
    await expect(toggleButton).toBeVisible();

    // 5. Verify Submit CTA exists
    const submitButton = page.locator('button[type="submit"]');
    await expect(submitButton).toHaveText('Enter Arena');

    // 6. Verify link to Register New Club
    const signupLink = page.locator('a', { hasText: 'Register New Club' });
    await expect(signupLink).toHaveAttribute('href', '/signup');
  });

  test('should display client-side validation errors on empty login submission', async ({ page }) => {
    await page.goto('/login');

    // Submit the form empty
    await page.click('button[type="submit"]');

    // Verify errors appear on the screen
    const usernameError = page.locator('span[role="alert"]:above(label[for="login-password"])');
    await expect(usernameError).toHaveText('Email or Username is required');

    const passwordError = page.locator('span[role="alert"]:below(input#login-password)');
    await expect(passwordError).toHaveText('Password is required');
  });

  test('should render the signup page correctly', async ({ page }) => {
    // Navigate to Signup page
    await page.goto('/signup');

    // 1. Verify Brand Header
    const headerTitle = page.locator('h1');
    await expect(headerTitle).toHaveText('Create Club');

    // 2. Verify all 5 input fields (including referral code option) are loaded
    await expect(page.locator('label[for="signup-username"]')).toHaveText('Manager Username');
    await expect(page.locator('input#signup-username')).toBeVisible();

    await expect(page.locator('label[for="signup-email"]')).toHaveText('Email Address');
    await expect(page.locator('input#signup-email')).toHaveAttribute('type', 'email');

    await expect(page.locator('label[for="signup-password"]')).toHaveText('Choose Password');
    await expect(page.locator('input#signup-password')).toHaveAttribute('type', 'password');

    await expect(page.locator('label[for="signup-confirm"]')).toHaveText('Confirm Password');
    await expect(page.locator('input#signup-confirm')).toHaveAttribute('type', 'password');

    await expect(page.locator('label[for="signup-referral"]')).toHaveText('Referral Code (Optional)');
    await expect(page.locator('input#signup-referral')).toBeVisible();

    // 3. Verify Registration Submit Button
    const registerButton = page.locator('button[type="submit"]');
    await expect(registerButton).toHaveText('Register & Initialize');

    // 4. Verify link back to login
    const loginLink = page.locator('a', { hasText: 'Sign In to Profile' });
    await expect(loginLink).toHaveAttribute('href', '/login');
  });

  test('should enforce input validation rules on signup page', async ({ page }) => {
    await page.goto('/signup');

    // 1. Test Username Autocomplete / Normalization
    // Type in mixed case with spaces
    await page.fill('input#signup-username', 'Manager Ten ');
    // Blurring/typing should trigger state updates, trailing spaces get stripped and lowercased
    const usernameValue = await page.inputValue('input#signup-username');
    expect(usernameValue).toBe('manager ten');

    // Submit and check that space triggers a character validation error
    await page.click('button[type="submit"]');
    await expect(page.locator('span[role="alert"]:below(input#signup-username)').first()).toHaveText(
      /Username can only contain letters, numbers, and underscores/i
    );

    // 2. Check length errors (too short: min 3)
    await page.fill('input#signup-username', 'ab'); 
    await page.click('button[type="submit"]');
    await expect(page.locator('span[role="alert"]:below(input#signup-username)').first()).toHaveText(
      /Username must be at least 3 characters long/i
    );

    // Check email error
    await page.fill('input#signup-email', 'invalidemail');
    await page.click('button[type="submit"]');
    await expect(page.locator('span[role="alert"]:below(input#signup-email)').first()).toHaveText(
      /Please enter a valid email address/i
    );

    // Check password mismatch error
    await page.fill('input#signup-password', '123456');
    await page.fill('input#signup-confirm', '123457');
    await page.click('button[type="submit"]');
    await expect(page.locator('span[role="alert"]:below(input#signup-confirm)').first()).toHaveText(
      /passwords do not match/i
    );
  });
});
