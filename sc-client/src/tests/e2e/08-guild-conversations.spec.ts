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
      .locator('[data-test="node-description-editor"]')
      .fill(guildCreator1Conv.conv);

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

  test('Other members see new channels and replies without reloading', async ({
    page,
    browser,
  }) => {
    const readerContext = await browser.newContext();
    const reader = await readerContext.newPage();
    const addNode = async (title: string, status?: string) => {
      await page.locator('[data-test="node-title-input"]').fill(title);
      await page.locator('[data-test="node-description-editor"]').fill(title);
      if (status) {
        await page.click('[data-test="node-status-selector"]');
        await page.getByRole('option', { name: status, exact: true }).click();
      }
      await page.click('[data-test="add-node-btn"]');
    };
    const openChannels = async (p: typeof page) => {
      await p.click('button[name="rightdrawerBtn"]');
      await p.getByRole('link', { name: 'Guild Channels' }).click();
      await expect(p).toHaveURL(/\/guild\/\d+\/channel$/);
    };
    try {
      await signInPage(player1, reader);
      await gotoGuildPage(guild1, 'View', reader);
      await openChannels(reader);
      await signInPage(guildCreator1, page);
      await gotoGuildPage(guild1, 'View', page);
      await openChannels(page);

      await page.click('[data-test="create-guild-channel-Btn"]');
      await addNode('Live channel');
      const link = (p: typeof page) =>
        p.getByRole('main').getByRole('link', { name: 'Live channel' }).first();
      await expect(link(reader)).toBeVisible();

      await link(reader).click();
      await expect(reader).toHaveURL(/\/channel\/\d+$/);
      const startReply = (p: typeof page) =>
        p
          .locator('[data-node-id]')
          .filter({ hasText: 'Live channel' })
          .getByRole('button', { name: 'Add child node' })
          .click();
      const readerTitle = reader.locator('[data-test="node-title-input"]');
      await startReply(reader);
      await readerTitle.fill('Unfinished reply');

      await link(page).click();
      await expect(page).toHaveURL(/\/channel\/\d+$/);
      await startReply(page);
      await addNode('Live reply', 'guild_draft');
      await expect(
        reader.getByRole('main').getByText('Live reply').first(),
      ).toBeVisible();
      await expect(readerTitle).toHaveValue('Unfinished reply');
    } finally {
      await readerContext.close();
    }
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
