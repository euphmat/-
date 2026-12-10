import { expect, type Page } from '@playwright/test';

/** テスト中の「現在時刻」（木曜日の午前。デモデータはこの日を基準に作られる） */
export const NOW = '2026-12-10T10:30:00+09:00';
export const TODAY = '2026-12-10';
export const TOMORROW = '2026-12-11';

export const ADMIN = { id: 'u01', name: '森田 啓介' };
export const GENERAL = { id: 'u02', name: '佐藤 花子' };

/**
 * 時計を固定してアプリを開く。
 * user を指定すると、最初の読み込み時だけその利用者でログインした状態にする。
 */
export async function openApp(page: Page, path = '/', opts: { user?: string } = {}) {
  await page.clock.install({ time: new Date(NOW) });
  if (opts.user) {
    await page.addInitScript((user) => {
      if (!sessionStorage.getItem('e2e-user-set')) {
        localStorage.setItem('mrs.currentUserId', user);
        sessionStorage.setItem('e2e-user-set', '1');
      }
    }, opts.user);
  }
  await page.goto(`/#${path}`);
  await waitReady(page);
}

export async function waitReady(page: Page) {
  await expect(page.getByText('会議室予約システムを準備しています')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('main')).toBeVisible();
}

export async function go(page: Page, path: string) {
  await page.evaluate((p) => {
    location.hash = p;
  }, path);
  await expect(page.locator('main')).toBeVisible();
}

/** ヘッダーのメニューから利用者を切り替える（デモ機能） */
export async function switchUser(page: Page, user: { id: string; name: string }) {
  await page.getByTestId('user-menu').click();
  await page.getByTestId('switch-user').click();
  await page.getByTestId(`user-option-${user.id}`).click();
  await expect(page.getByTestId('user-menu')).toContainText(user.name);
}

/** 空室検索で「空室のみ」を表示し、最初の空室の「予約する」を押す。会議室 ID を返す */
export async function reserveFirstFreeRoom(page: Page, query: string): Promise<string> {
  await go(page, `/search?${query}&free=1`);
  const button = page.locator('[data-testid^="reserve-"]:not([aria-disabled="true"])').first();
  await expect(button).toBeVisible();
  const testId = (await button.getAttribute('data-testid')) ?? '';
  await button.click();
  await expect(page.getByRole('heading', { name: '予約登録' })).toBeVisible();
  return testId.replace('reserve-', '');
}

export async function submitReservation(page: Page, title: string) {
  await page.locator('#f-title').fill(title);
  await page.getByTestId('submit-reservation').click();
  await expect(page.getByTestId('reservation-done')).toBeVisible();
}

export function toast(page: Page) {
  return page.getByTestId('toast').last();
}
