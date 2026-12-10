import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../data/masters';
import { generateDemoData } from '../data/seed';
import { migrateLegacyNames } from './store';

const now = new Date(2026, 11, 10, 10, 30);
const LEGACY = '会議室予約システム';

describe('migrateLegacyNames', () => {
  it('leaves freshly generated data untouched', () => {
    const data = generateDemoData(now);
    const res = migrateLegacyNames(data);
    expect(res.keys).toEqual([]);
    expect(res.data).toBe(data);
    expect(data.settings.systemName).toBe('施設予約システム');
  });

  it('renames the old default system name and the seeded notice saved by an earlier version', () => {
    const data = generateDemoData(now);
    const legacy = {
      ...data,
      settings: { ...data.settings, systemName: LEGACY },
      notices: data.notices.map((n) => (n.id === 'ntc_006' ? { ...n, title: `${LEGACY}をリニューアルしました`, body: `${LEGACY}をリニューアルしました。\n本文` } : n)),
    };
    const res = migrateLegacyNames(legacy);
    expect(res.keys).toEqual(['settings', 'notices']);
    expect(res.data.settings.systemName).toBe(DEFAULT_SETTINGS.systemName);
    const notice = res.data.notices.find((n) => n.id === 'ntc_006')!;
    expect(notice.title).toBe('施設予約システムをリニューアルしました');
    expect(notice.body).toBe('施設予約システムをリニューアルしました。\n本文');
    // ほかの設定値・お知らせは変えない
    expect({ ...res.data.settings, systemName: LEGACY }).toEqual(legacy.settings);
    expect(res.data.notices.filter((n) => n.id !== 'ntc_006')).toEqual(legacy.notices.filter((n) => n.id !== 'ntc_006'));
  });

  it('fills in the default organization name once for data saved before it existed', () => {
    const data = generateDemoData(now);
    const legacy = { ...data, settings: { ...data.settings, orgName: '' }, meta: { schemaVersion: data.meta.schemaVersion, seededOn: data.meta.seededOn } };
    const res = migrateLegacyNames(legacy);
    expect(res.keys.sort()).toEqual(['meta', 'settings']);
    expect(res.data.settings.orgName).toBe(DEFAULT_SETTINGS.orgName);
    expect(res.data.meta.orgNameApplied).toBe(true);
    // 2 回目以降は、管理者が空欄にした組織名をそのまま残す
    const cleared = { ...res.data, settings: { ...res.data.settings, orgName: '' } };
    expect(migrateLegacyNames(cleared).data.settings.orgName).toBe('');
  });

  it('keeps an organization name saved by an earlier version', () => {
    const data = generateDemoData(now);
    const legacy = { ...data, settings: { ...data.settings, orgName: '本社' }, meta: { schemaVersion: data.meta.schemaVersion, seededOn: data.meta.seededOn } };
    const res = migrateLegacyNames(legacy);
    expect(res.keys).toEqual(['meta']);
    expect(res.data.settings.orgName).toBe('本社');
  });

  it('renames the old default user saved by an earlier version', () => {
    const data = generateDemoData(now);
    const OLD = '森田 啓介';
    const legacy = {
      ...data,
      users: data.users.map((u) => (u.id === 'u01' ? { ...u, name: OLD, kana: 'モリタ ケイスケ', email: 'keisuke.morita@example.com' } : u)),
      notifications: [{ ...data.notifications[0], body: `${OLD} さんが予約を変更しました` }, ...data.notifications.slice(1)],
    };
    const res = migrateLegacyNames(legacy);
    expect(res.keys).toEqual(expect.arrayContaining(['users', 'notifications', 'logs']));
    const u01 = res.data.users.find((u) => u.id === 'u01')!;
    expect(u01).toMatchObject({ name: '松本 秀一郎', kana: 'マツモト シュウイチロウ', email: 'shuichiro.matsumoto@example.com' });
    expect(res.data.notifications[0].body).toBe('松本 秀一郎 さんが予約を変更しました');
    expect(res.data.users.filter((u) => u.id !== 'u01')).toEqual(legacy.users.filter((u) => u.id !== 'u01'));
  });

  it('keeps a default user name that an administrator changed', () => {
    const data = generateDemoData(now);
    const custom = { ...data, users: data.users.map((u) => (u.id === 'u01' ? { ...u, name: '山田 一郎' } : u)) };
    const res = migrateLegacyNames(custom);
    expect(res.keys).toEqual([]);
  });

  it('keeps a system name that an administrator chose', () => {
    const data = generateDemoData(now);
    const custom = { ...data, settings: { ...data.settings, systemName: '会議室・設備予約' } };
    const res = migrateLegacyNames(custom);
    expect(res.keys).toEqual([]);
    expect(res.data.settings.systemName).toBe('会議室・設備予約');
  });
});
