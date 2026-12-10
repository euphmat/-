import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test.describe('ヘッダーの検索', () => {
  test('日本語入力の確定の Enter では候補が消えず、次の Enter で検索結果へ移る', async ({ page }) => {
    await openApp(page, '/');
    const input = page.getByRole('combobox', { name: '会議室・拠点・設備で検索' });
    const list = page.locator('#global-search-results');

    await input.fill('大阪');
    await expect(list.getByRole('option', { name: /大阪本社/ }).first()).toBeVisible();

    // 変換確定の Enter（Chrome: isComposing、Safari: keyCode 229）
    await input.evaluate((el) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
      const safari = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      Object.defineProperty(safari, 'keyCode', { get: () => 229 });
      el.dispatchEvent(safari);
    });
    await expect(list).toBeVisible();
    await expect(input).toHaveValue('大阪');
    expect(page.url()).not.toContain('/search');

    // 通常の Enter で先頭の候補（大阪本社の会議室）へ
    await input.press('Enter');
    await expect(page).toHaveURL(/#\/search\?site=osaka/);
    await expect(page.locator('[data-testid^="result-"]').first()).toBeVisible();
  });

  test('キーワード検索は全拠点が対象になる', async ({ page }) => {
    await openApp(page, '/');
    const input = page.getByRole('combobox', { name: '会議室・拠点・設備で検索' });
    await input.fill('大阪');
    await page.locator('#global-search-results').getByRole('option', { name: '「大阪」で空室を検索' }).click();
    await expect(page).toHaveURL(/site=all&q=/);
    await expect(page.locator('[data-testid^="result-"]').first()).toBeVisible();
  });
});
