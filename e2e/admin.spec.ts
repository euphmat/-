import { expect, test } from '@playwright/test';
import { go, openApp, toast, TOMORROW } from './helpers';

test.describe('管理者機能', () => {
  test('会議室を追加すると、施設一覧・空室検索に表示される', async ({ page }) => {
    await openApp(page, '/admin/rooms');
    await page.getByTestId('add-room').click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#rf-site').selectOption('fukuoka');
    await dialog.locator('#rf-name').fill('E2E会議室');
    await dialog.locator('#rf-cap').fill('10');
    await dialog.getByLabel('モニター', { exact: false }).first().check();
    await dialog.getByRole('button', { name: '追加する' }).click();
    await expect(toast(page)).toContainText('会議室を追加しました');
    await expect(page.locator('tr', { hasText: 'E2E会議室' })).toBeVisible();

    await go(page, '/facilities?site=fukuoka');
    await expect(page.getByText('E2E会議室').first()).toBeVisible();
    await go(page, `/search?site=fukuoka&date=${TOMORROW}&start=10:00&end=11:00`);
    await expect(page.getByText('E2E会議室').first()).toBeVisible();
  });

  test('入力に誤りがあると保存せずにエラーを表示する', async ({ page }) => {
    await openApp(page, '/admin/rooms?new=1');
    const dialog = page.getByRole('dialog');
    await dialog.locator('#rf-cap').fill('0');
    await dialog.getByRole('button', { name: '追加する' }).click();
    await expect(dialog.getByText('会議室名を入力してください')).toBeVisible();
    await expect(dialog.getByText('1〜500の整数で入力してください')).toBeVisible();
  });

  test('利用停止を設定すると、重複する予約をキャンセルして一覧に表示される', async ({ page }) => {
    await openApp(page, '/admin/blocks');
    await page.locator('.room-pick-item', { hasText: '会議室A' }).first().click();
    await page.getByRole('button', { name: '設備工事', exact: true }).click();
    const conflicts = page.getByTestId('cancel-conflicts');
    if (await conflicts.isVisible()) await conflicts.check();
    await page.getByTestId('submit-block').click();
    await expect(toast(page)).toContainText('利用停止を設定しました');
    await expect(page.locator('[data-testid^="block-group-"]', { hasText: '設備工事' })).toBeVisible();
  });

  test('分析レポートを表示し、CSV をダウンロードできる', async ({ page }) => {
    await openApp(page, '/reports');
    await expect(page.getByTestId('kpi-utilization')).toBeVisible();
    await expect(page.getByTestId('kpi-reservations')).toContainText(/\d/);
    await page.getByRole('tab', { name: '時間帯別' }).click();
    await expect(page.locator('.heatmap').first()).toBeVisible();
    await page.getByRole('tab', { name: 'レポート出力' }).click();
    const download = page.waitForEvent('download');
    await page.getByTestId('export-rooms').click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.csv$/);
  });

  test('各種設定でシステム名を変更するとヘッダーに反映される', async ({ page }) => {
    await openApp(page, '/admin/settings');
    await page.getByLabel('組織名').fill('サンプル商事');
    await page.getByTestId('save-settings').click();
    await expect(toast(page)).toContainText('設定を保存しました');
    await expect(page.locator('.brand')).toContainText('サンプル商事');
  });
});
