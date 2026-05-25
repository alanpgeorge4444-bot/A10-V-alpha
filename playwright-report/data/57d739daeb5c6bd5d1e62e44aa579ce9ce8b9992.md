# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> Authentication Layout and DOM Verification >> should render the signup page correctly
- Location: tests\auth.spec.ts:63:3

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator:  locator('label[for="signup-referral"]')
Expected: "Referral Code (Optional)"
Received: "Invite Code (Optional)"
Timeout:  5000ms

Call log:
  - Expect "toHaveText" with timeout 5000ms
  - waiting for locator('label[for="signup-referral"]')
    14 × locator resolved to <label for="signup-referral" class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 font-mono">Invite Code (Optional)</label>
       - unexpected value "Invite Code (Optional)"

```

```yaml
- text: Invite Code (Optional)
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Authentication Layout and DOM Verification', () => {
  4   |   
  5   |   test('should render the login page correctly', async ({ page }) => {
  6   |     // Navigate to Login page
  7   |     await page.goto('/login');
  8   | 
  9   |     // 1. Verify Page Title / Document DOM Metadata
  10  |     await expect(page).toHaveTitle(/a10/i);
  11  | 
  12  |     // 2. Verify AuthCard and Brand Header are present
  13  |     const headerTitle = page.locator('h1');
  14  |     await expect(headerTitle).toHaveText('Sign In');
  15  |     
  16  |     const subtitle = page.locator('p', { hasText: 'social football squad' });
  17  |     await expect(subtitle).toBeVisible();
  18  | 
  19  |     // 3. Verify Form Fields Exist and have proper accessibility bindings
  20  |     const usernameLabel = page.locator('label[for="login-identifier"]');
  21  |     await expect(usernameLabel).toHaveText('Username or Email');
  22  | 
  23  |     const usernameInput = page.locator('input#login-identifier');
  24  |     await expect(usernameInput).toBeVisible();
  25  |     await expect(usernameInput).toHaveAttribute('placeholder', 'manager10 or manager@a10.com');
  26  |     await expect(usernameInput).toHaveAttribute('autocomplete', 'username');
  27  | 
  28  |     const passwordLabel = page.locator('label[for="login-password"]');
  29  |     await expect(passwordLabel).toHaveText('Password');
  30  | 
  31  |     const passwordInput = page.locator('input#login-password');
  32  |     await expect(passwordInput).toBeVisible();
  33  |     await expect(passwordInput).toHaveAttribute('type', 'password');
  34  |     await expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
  35  | 
  36  |     // 4. Verify Password Visibility Toggle Button is accessible
  37  |     const toggleButton = page.locator('button[aria-label="Show password"]');
  38  |     await expect(toggleButton).toBeVisible();
  39  | 
  40  |     // 5. Verify Submit CTA exists
  41  |     const submitButton = page.locator('button[type="submit"]');
  42  |     await expect(submitButton).toHaveText('Enter Arena');
  43  | 
  44  |     // 6. Verify link to Register New Club
  45  |     const signupLink = page.locator('a', { hasText: 'Register New Club' });
  46  |     await expect(signupLink).toHaveAttribute('href', '/signup');
  47  |   });
  48  | 
  49  |   test('should display client-side validation errors on empty login submission', async ({ page }) => {
  50  |     await page.goto('/login');
  51  | 
  52  |     // Submit the form empty
  53  |     await page.click('button[type="submit"]');
  54  | 
  55  |     // Verify errors appear on the screen
  56  |     const usernameError = page.locator('span[role="alert"]:above(label[for="login-password"])');
  57  |     await expect(usernameError).toHaveText('Email or Username is required');
  58  | 
  59  |     const passwordError = page.locator('span[role="alert"]:below(input#login-password)');
  60  |     await expect(passwordError).toHaveText('Password is required');
  61  |   });
  62  | 
  63  |   test('should render the signup page correctly', async ({ page }) => {
  64  |     // Navigate to Signup page
  65  |     await page.goto('/signup');
  66  | 
  67  |     // 1. Verify Brand Header
  68  |     const headerTitle = page.locator('h1');
  69  |     await expect(headerTitle).toHaveText('Create Club');
  70  | 
  71  |     // 2. Verify all 5 input fields (including referral code option) are loaded
  72  |     await expect(page.locator('label[for="signup-username"]')).toHaveText('Manager Username');
  73  |     await expect(page.locator('input#signup-username')).toBeVisible();
  74  | 
  75  |     await expect(page.locator('label[for="signup-email"]')).toHaveText('Email Address');
  76  |     await expect(page.locator('input#signup-email')).toHaveAttribute('type', 'email');
  77  | 
  78  |     await expect(page.locator('label[for="signup-password"]')).toHaveText('Choose Password');
  79  |     await expect(page.locator('input#signup-password')).toHaveAttribute('type', 'password');
  80  | 
  81  |     await expect(page.locator('label[for="signup-confirm"]')).toHaveText('Confirm Password');
  82  |     await expect(page.locator('input#signup-confirm')).toHaveAttribute('type', 'password');
  83  | 
> 84  |     await expect(page.locator('label[for="signup-referral"]')).toHaveText('Referral Code (Optional)');
      |                                                                ^ Error: expect(locator).toHaveText(expected) failed
  85  |     await expect(page.locator('input#signup-referral')).toBeVisible();
  86  | 
  87  |     // 3. Verify Registration Submit Button
  88  |     const registerButton = page.locator('button[type="submit"]');
  89  |     await expect(registerButton).toHaveText('Register & Initialize');
  90  | 
  91  |     // 4. Verify link back to login
  92  |     const loginLink = page.locator('a', { hasText: 'Sign In to Profile' });
  93  |     await expect(loginLink).toHaveAttribute('href', '/login');
  94  |   });
  95  | 
  96  |   test('should enforce input validation rules on signup page', async ({ page }) => {
  97  |     await page.goto('/signup');
  98  | 
  99  |     // 1. Test Username Autocomplete / Normalization
  100 |     // Type in mixed case with spaces
  101 |     await page.fill('input#signup-username', 'Manager Ten ');
  102 |     // Blurring/typing should trigger state updates, trailing spaces get stripped and lowercased
  103 |     const usernameValue = await page.inputValue('input#signup-username');
  104 |     expect(usernameValue).toBe('manager ten');
  105 | 
  106 |     // Submit and check that space triggers a character validation error
  107 |     await page.click('button[type="submit"]');
  108 |     await expect(page.locator('span[role="alert"]:below(input#signup-username)').first()).toHaveText(
  109 |       /Username can only contain letters, numbers, and underscores/i
  110 |     );
  111 | 
  112 |     // 2. Check length errors (too short: min 3)
  113 |     await page.fill('input#signup-username', 'ab'); 
  114 |     await page.click('button[type="submit"]');
  115 |     await expect(page.locator('span[role="alert"]:below(input#signup-username)').first()).toHaveText(
  116 |       /Username must be at least 3 characters long/i
  117 |     );
  118 | 
  119 |     // Check email error
  120 |     await page.fill('input#signup-email', 'invalidemail');
  121 |     await page.click('button[type="submit"]');
  122 |     await expect(page.locator('span[role="alert"]:below(input#signup-email)').first()).toHaveText(
  123 |       /Please enter a valid email address/i
  124 |     );
  125 | 
  126 |     // Check password mismatch error
  127 |     await page.fill('input#signup-password', '123456');
  128 |     await page.fill('input#signup-confirm', '123457');
  129 |     await page.click('button[type="submit"]');
  130 |     await expect(page.locator('span[role="alert"]:below(input#signup-confirm)').first()).toHaveText(
  131 |       /passwords do not match/i
  132 |     );
  133 |   });
  134 | });
  135 | 
```