export type SaleEvent = { date: string; name: string; kind: 'double-day' | 'payday' | 'black-friday' | 'tet' };

const tetDates: Record<number, string> = {
  2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03',
};

const p2 = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}`;

export function getSaleEvents(year: number): SaleEvent[] {
  const events: SaleEvent[] = [];
  for (let m = 1; m <= 12; m++) {
    events.push({ date: iso(year, m, m), name: `Sale ${m}.${m}`, kind: 'double-day' });
    events.push({ date: iso(year, m, 15), name: `Ngày lương 15/${m}`, kind: 'payday' });
    const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
    events.push({ date: iso(year, m, last), name: `Ngày lương ${last}/${m}`, kind: 'payday' });
  }
  // Black Friday: thứ Sáu sau thứ Năm thứ 4 của tháng 11
  const dow1 = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const thu4 = 1 + ((4 - dow1 + 7) % 7) + 21;
  events.push({ date: iso(year, 11, thu4 + 1), name: 'Black Friday', kind: 'black-friday' });
  if (tetDates[year]) events.push({ date: tetDates[year], name: 'Tết Nguyên Đán', kind: 'tet' });
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

/** Sự kiện trong [fromDate, fromDate + days), fromDate dạng 'YYYY-MM-DD'; tính theo UTC trên ngày thuần. */
export function upcomingSaleEvents(fromDate: string, days: number): SaleEvent[] {
  const [y, m, d] = fromDate.split('-').map(Number) as [number, number, number];
  const start = Date.UTC(y, m - 1, d);
  const end = new Date(start + days * 86400000).toISOString().slice(0, 10);
  const endYear = Number(end.slice(0, 4));
  const years = new Set([y, endYear]);
  return [...years]
    .flatMap(getSaleEvents)
    .filter((e) => e.date >= fromDate && e.date < end)
    .sort((a, b) => a.date.localeCompare(b.date));
}
