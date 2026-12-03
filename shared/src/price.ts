function parsePart(part: string): number | null {
  const s = part.trim();
  // Kiểu API: "123000.00" (2 chữ số thập phân)
  const n = /^\d+\.\d{2}$/.test(s) ? Math.round(Number(s)) : Number(s.replace(/\D/g, ''));
  return Number.isFinite(n) && n > 0 && s.replace(/\D/g, '') !== '' ? n : null;
}

/** Trả giá nguyên dương thấp nhất, hoặc null nếu không đọc được / ≤ 0. */
export function parseVndPrice(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === 'number') {
    return Number.isFinite(input) && input > 0 ? Math.round(input) : null;
  }
  const nums = input.split(/[-–—]/).map(parsePart).filter((n): n is number => n !== null);
  return nums.length ? Math.min(...nums) : null;
}

const fmt = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
export function formatVnd(n: number): string {
  return fmt.format(n);
}
