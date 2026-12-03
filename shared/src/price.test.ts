import { describe, expect, it } from 'vitest';
import { formatVnd, parseVndPrice } from './price.ts';

describe('parseVndPrice', () => {
  it('parses vietnamese strings', () => {
    expect(parseVndPrice('₫1.234.000')).toBe(1234000);
    expect(parseVndPrice('1.234.000 ₫')).toBe(1234000);
    expect(parseVndPrice('123000.00')).toBe(123000);
    expect(parseVndPrice('₫99.000 - ₫150.000')).toBe(99000);
    expect(parseVndPrice('₫150.000 – ₫99.000')).toBe(99000);
    expect(parseVndPrice(250000)).toBe(250000);
  });
  it('returns null for unreadable or non-positive', () => {
    expect(parseVndPrice('0')).toBeNull();
    expect(parseVndPrice('')).toBeNull();
    expect(parseVndPrice(null)).toBeNull();
    expect(parseVndPrice(undefined)).toBeNull();
    expect(parseVndPrice('abc')).toBeNull();
    expect(parseVndPrice(-5)).toBeNull();
    expect(parseVndPrice(NaN)).toBeNull();
  });
});

describe('formatVnd', () => {
  it('formats', () => {
    expect(formatVnd(1234000).replace(/[  ]/g, ' ')).toBe('1.234.000 ₫');
  });
});
