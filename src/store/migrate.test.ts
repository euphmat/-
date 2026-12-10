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

  it('keeps a system name that an administrator chose', () => {
    const data = generateDemoData(now);
    const custom = { ...data, settings: { ...data.settings, systemName: '会議室・設備予約' } };
    const res = migrateLegacyNames(custom);
    expect(res.keys).toEqual([]);
    expect(res.data.settings.systemName).toBe('会議室・設備予約');
  });
});
