import { describe, expect, it } from 'vitest';
import { ALERT_TYPES, CATEGORIES, PLATFORMS, PRODUCT_STATUSES, TRACK_STATUSES } from './enums.ts';

describe('enums', () => {
  it('khớp Global Constraints', () => {
    expect(PLATFORMS).toEqual(['shopee', 'tiktok', 'other']);
    expect(CATEGORIES).toEqual(['skincare', 'makeup', 'body', 'hair', 'perfume', 'other']);
    expect(PRODUCT_STATUSES).toEqual(['dang-dung', 'het', 'muon-mua']);
    expect(TRACK_STATUSES).toEqual(['ok', 'blocked', 'unsupported', 'pending']);
    expect(ALERT_TYPES).toEqual(['target-hit', 'price-drop', 'sale-event']);
  });
});
