import { test as setup, expect } from '@playwright/test';

// Only the test backend listens here, so this cannot reset another database.
const RESET_URL = 'http://127.0.0.1:3099/reset';

setup('reset the test database', async ({ request }) => {
  const response = await request
    .post(RESET_URL)
    .catch((error: Error) => {
      throw new Error(
        `Cannot reach the test backend. Start it with "npm run test_playwright" in server/.\n${error.message}`,
      );
    });
  expect(response.ok(), await response.text()).toBeTruthy();
});
