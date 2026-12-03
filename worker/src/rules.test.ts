import { describe, expect, it } from 'vitest';
import { evaluatePrice, inQuietHours, shouldNotify } from './rules';

describe('evaluatePrice', () => {
  it('target-hit khi giá <= mục tiêu', () => {
    expect(evaluatePrice({ newPrice: 90000, targetPrice: 100000, alertOnAnyDrop: false, dropThresholdPct: 10 })).toEqual([
      'target-hit',
    ]);
  });
  it('price-drop khi giảm >= ngưỡng so với min 30 ngày', () => {
    expect(evaluatePrice({ newPrice: 89000, min30d: 100000, alertOnAnyDrop: true, dropThresholdPct: 10 })).toEqual([
      'price-drop',
    ]);
  });
  it('không báo khi giảm chưa đủ ngưỡng', () => {
    expect(evaluatePrice({ newPrice: 95000, min30d: 100000, alertOnAnyDrop: true, dropThresholdPct: 10 })).toEqual([]);
  });
  it('không price-drop khi chưa có min30d hoặc tắt alertOnAnyDrop', () => {
    expect(evaluatePrice({ newPrice: 1000, alertOnAnyDrop: true, dropThresholdPct: 10 })).toEqual([]);
    expect(evaluatePrice({ newPrice: 1000, min30d: 100000, alertOnAnyDrop: false, dropThresholdPct: 10 })).toEqual([]);
  });
  it('không báo khi giá không hợp lệ (0)', () => {
    expect(
      evaluatePrice({ newPrice: 0, targetPrice: 100000, min30d: 100000, alertOnAnyDrop: true, dropThresholdPct: 10 }),
    ).toEqual([]);
  });
});

describe('shouldNotify', () => {
  const now = new Date('2026-12-03T10:00:00Z');
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
  it('true khi chưa gửi bao giờ', () => {
    expect(shouldNotify(undefined, 90000, now)).toBe(true);
  });
  it('false khi đã gửi 2h trước cùng giá', () => {
    expect(shouldNotify({ sentAt: hoursAgo(2), price: 90000 }, 90000, now)).toBe(false);
  });
  it('true khi đã quá 24h', () => {
    expect(shouldNotify({ sentAt: hoursAgo(25), price: 90000 }, 90000, now)).toBe(true);
  });
  it('true khi giá thấp hơn lần gửi trước', () => {
    expect(shouldNotify({ sentAt: hoursAgo(2), price: 90000 }, 85000, now)).toBe(true);
  });
});

describe('inQuietHours', () => {
  it('00:30 giờ VN nằm trong 23:00–07:00', () => {
    expect(inQuietHours(new Date('2026-12-03T17:30:00Z'), '23:00', '07:00')).toBe(true);
  });
  it('12:00 giờ VN không nằm trong 23:00–07:00', () => {
    expect(inQuietHours(new Date('2026-12-03T05:00:00Z'), '23:00', '07:00')).toBe(false);
  });
  it('hỗ trợ khoảng trong ngày, biên và tắt', () => {
    // 13:00 VN
    expect(inQuietHours(new Date('2026-12-03T06:00:00Z'), '12:00', '14:00')).toBe(true);
    // 07:00 VN đúng biên kết thúc -> không im lặng
    expect(inQuietHours(new Date('2026-12-03T00:00:00Z'), '23:00', '07:00')).toBe(false);
    // start == end -> tắt giờ im lặng
    expect(inQuietHours(new Date('2026-12-03T17:30:00Z'), '00:00', '00:00')).toBe(false);
  });
});
