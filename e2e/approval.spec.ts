import { expect, test } from '@playwright/test';
import { ADMIN, GENERAL, go, openApp, reserveFirstFreeRoom, submitReservation, switchUser, toast } from './helpers';

test('承認制の会議室：一般利用者が申請 → 管理者が承認 → 申請者に通知される', async ({ page }) => {
  await openApp(page, '/', { user: GENERAL.id });
  await expect(page.getByTestId('user-menu')).toContainText(GENERAL.name);
  // 一般利用者には管理者メニューが表示されない
  await expect(page.getByRole('link', { name: '承認管理' })).toHaveCount(0);

  const title = 'E2E 来客打合せ';
  await reserveFirstFreeRoom(page, 'site=tokyo&date=2026-12-14&start=16:00&end=17:00&type=reception');
  await submitReservation(page, title);
  await expect(page.getByTestId('reservation-done')).toContainText('承認申請を受け付けました');
  await expect(page.getByTestId('reservation-done')).toContainText('承認待ち');

  // 管理者に切り替えて承認
  await switchUser(page, ADMIN);
  await go(page, '/admin/approvals');
  const row = page.locator('[data-testid^="pending-"]', { hasText: title });
  await expect(row).toBeVisible();
  await row.locator('[data-testid^="approve-"]').click();
  await expect(toast(page)).toContainText('承認');
  await expect(row).toHaveCount(0);

  // 申請者の通知と予約一覧に反映される
  await switchUser(page, GENERAL);
  await page.getByTestId('notifications').click();
  await expect(page.getByText(`予約が承認されました: ${title}`)).toBeVisible();
  await page.keyboard.press('Escape');
  await go(page, '/reservations');
  await expect(page.locator('[data-testid^="my-res-"]', { hasText: title })).toContainText('予約確定');
});

test('一般利用者は管理画面を開けない', async ({ page }) => {
  await openApp(page, '/admin/rooms', { user: GENERAL.id });
  await expect(page.getByTestId('add-room')).toHaveCount(0);
  await expect(page.getByText('このページは管理者のみ利用できます')).toBeVisible();
});
