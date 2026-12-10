import { expect, test } from '@playwright/test';
import { go, openApp, reserveFirstFreeRoom, submitReservation, toast, TOMORROW } from './helpers';

test.describe('予約の基本操作', () => {
  test('ホーム画面が表示され、主要な情報が読み込まれる', async ({ page }) => {
    await openApp(page, '/');
    await expect(page.getByRole('link', { name: 'Matsumoto 松本グループ 施設予約システム ホーム' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'お知らせ' })).toBeVisible();
    // サイドバーから空室検索へ
    await page.locator('#app-sidebar').getByRole('link', { name: '会議室を予約' }).click();
    await expect(page.getByRole('heading', { name: '会議室を探す' })).toBeVisible();
    await expect(page.locator('[data-testid^="result-"]').first()).toBeVisible();
  });

  test('メニューボタンでサイドバーを開閉でき、状態は再読み込み後も残る', async ({ page }) => {
    await openApp(page, '/');
    const toggle = page.getByTestId('sidebar-toggle');
    const sidebar = page.locator('#app-sidebar');
    await expect(sidebar).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(sidebar).toBeHidden();
    await page.reload();
    await expect(sidebar).toBeHidden();
    await page.getByTestId('sidebar-toggle').click();
    await expect(sidebar).toBeVisible();
  });

  test('空室を検索して予約し、予約一覧・再読み込み後も残っている', async ({ page }) => {
    await openApp(page, '/');
    const title = 'E2E 予約テスト会議';
    await reserveFirstFreeRoom(page, `site=tokyo&date=${TOMORROW}&start=19:00&end=20:00`);
    await submitReservation(page, title);
    await expect(page.getByTestId('reservation-done')).toContainText('予約が完了しました');
    await expect(page.getByTestId('reservation-done')).toContainText('19:00〜20:00');

    await page.getByRole('link', { name: '予約一覧へ' }).click();
    await expect(page.locator('[data-testid^="my-res-"]', { hasText: title })).toBeVisible();

    // ブラウザ内（IndexedDB）に保存されている
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.locator('[data-testid^="my-res-"]', { hasText: title })).toBeVisible();
  });

  test('同じ時間帯に重ねて予約しようとすると、空いている時間・会議室を提案する', async ({ page }) => {
    await openApp(page, '/');
    const roomId = await reserveFirstFreeRoom(page, `site=tokyo&date=${TOMORROW}&start=19:00&end=20:00`);
    await submitReservation(page, '先に入れた予約');

    await go(page, `/reserve?room=${roomId}&date=${TOMORROW}&start=19:00&end=20:00`);
    await expect(page.getByTestId('conflict-box')).toBeVisible();
    await page.locator('#f-title').fill('重複を回避した予約');
    // 重複している間は予約ボタンが無効
    await expect(page.getByTestId('submit-reservation')).toHaveAttribute('aria-disabled', 'true');

    // 提案された時間を選ぶと予約できる
    await page.getByTestId('suggest-time').first().click();
    await expect(page.getByTestId('conflict-box')).toHaveCount(0);
    await expect(page.getByTestId('submit-reservation')).toHaveAttribute('aria-disabled', 'false');
    await page.getByTestId('submit-reservation').click();
    await expect(page.getByTestId('reservation-done')).toContainText('予約が完了しました');
  });

  test('予約をキャンセルできる', async ({ page }) => {
    await openApp(page, '/');
    const title = 'キャンセルする会議';
    await reserveFirstFreeRoom(page, `site=osaka&date=${TOMORROW}&start=19:00&end=20:00`);
    await submitReservation(page, title);
    await page.getByRole('link', { name: '予約一覧へ' }).click();

    const row = page.locator('[data-testid^="my-res-"]', { hasText: title });
    await row.getByRole('button', { name: 'その他の操作' }).click();
    await page.getByRole('menuitem', { name: 'キャンセルする' }).or(page.locator('.menu-item', { hasText: 'キャンセルする' })).first().click();
    await page.getByTestId('confirm-ok').click();
    await expect(toast(page)).toContainText('キャンセル');
    await expect(row).toHaveCount(0);

    await page.getByRole('tab', { name: /キャンセル・却下/ }).click();
    await expect(page.locator('[data-testid^="my-res-"]', { hasText: title })).toContainText('キャンセル');
  });
});
