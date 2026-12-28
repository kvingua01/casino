const { test, expect } = require('@playwright/test');

test('each game offers a free challenge and remembers solved puzzles across tabs', async ({page}) => {
  await page.setViewportSize({width:360,height:780});
  await page.goto('/');
  await page.click('#practice summary');
  for (const [game, answer] of Object.entries({roulette:1, blackjack:0, slots:2, plinko:1, racing:0})) {
    await page.click('[data-game="' + game + '"]');
    const choices = page.locator('#choices button');
    await choices.nth((answer + 1) % 3).click();
    await expect(page.locator('#explanation')).toContainText('Try again');
    await choices.nth(answer).click();
    await expect(page.locator('#explanation')).toContainText('Correct');
    await expect(page.locator('#balance')).toHaveText('100');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
  await page.click('[data-game="roulette"]');
  await expect(page.locator('#choices .correct')).toHaveText('Nothing');
});
