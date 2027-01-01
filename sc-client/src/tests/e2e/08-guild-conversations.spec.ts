import { test, expect } from '@playwright/test';
import { gotoGuildPage, signInPage } from '../utilities/utility';
import {
  guild1,
  guildCreator1,
  guildCreator1Conv,
  player1,
} from '../utilities/StoreMocks';

test.describe('Guild 1 conversation', () => {
  test('GuildCreator1 creates and navigates to a new guild channel', async ({
    page,
  }) => {
    await signInPage(guildCreator1, page);
    await gotoGuildPage(guild1, 'View', page);

    // Open right drawer and go to guild channel list
    await page.click('button[name="rightdrawerBtn"]');
    await page.getByRole('link', { name: 'Guild Channels' }).click();

    // Should be on /guild/:id/channel
    await expect(page).toHaveURL(/\/guild\/\d+\/channel$/);

    // Click create button
    await page.click('[data-test="create-guild-channel-Btn"]');

    // Fill in new channel title
    await page
      .locator('[data-test="node-title-input"]')
      .fill(guildCreator1Conv.title);

    await page
      .locator('[data-test="node-description-editor"] [contenteditable="true"]')
      .fill(guildCreator1Conv.conv!);

    // Confirm creation
    await page.click('[data-test="add-node-btn"]');

    // Expect success toast
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'Channel created successfully' }),
    ).toBeVisible();

    // Click the channel link in the page itself: the right drawer, which is
    // closing at this point, contains a link with the same name.
    const channelLink = page
      .getByRole('main')
      .getByRole('link', { name: guildCreator1Conv.title })
      .first();
    await expect(channelLink).toBeVisible();
    await channelLink.click();

    // Should navigate to new guild channel conversation
    await expect(page).toHaveURL(/\/guild\/\d+\/channel\/\d+$/);
  });

  test('Regular guild member does not see the create channel button', async ({
    page,
  }) => {
    await signInPage(player1, page);
    await gotoGuildPage(guild1, 'View', page);

    await page.click('button[name="rightdrawerBtn"]');
    await page.getByRole('link', { name: 'Guild Channels' }).click();
    await expect(page).toHaveURL(/\/guild\/\d+\/channel$/);

    await expect(
      page.locator('[data-test="create-guild-channel-Btn"]'),
    ).toBeHidden();
  });
});
