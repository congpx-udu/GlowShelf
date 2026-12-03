import type { ProductDTO } from './types';

/** Phần trăm giảm lớn nhất trong các link: ưu tiên discountPct, sau đó tính từ giá gốc. undefined nếu API chưa cung cấp. */
export function salePercent(product: ProductDTO): number | undefined {
  let best: number | undefined;
  for (const l of product.links) {
    let pct: number | undefined;
    if (l.discountPct != null) pct = l.discountPct;
    else if (l.originalPrice != null && l.lastPrice != null && l.originalPrice > l.lastPrice) {
      pct = ((l.originalPrice - l.lastPrice) / l.originalPrice) * 100;
    }
    if (pct != null && pct > 0 && (best == null || pct > best)) best = pct;
  }
  return best == null ? undefined : Math.round(best);
}

export function saleBadgeText(product: ProductDTO): string {
  const pct = salePercent(product);
  return pct ? `Đang sale −${pct}%` : 'Đang sale';
}

/** Ngày hôm nay theo giờ VN, dạng YYYY-MM-DD. */
export function todayVn(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function daysUntil(date: string, from = todayVn()): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function formatDateVi(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/** "Hôm nay" / "Ngày mai" / "Còn N ngày". */
export function countdown(days: number): string {
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Ngày mai';
  return `Còn ${days} ngày`;
}

/** Giá đang hiển thị (bestPrice) và giá gốc gạch ngang của chính link đó, nếu sàn trả giá gốc cao hơn. */
export function priceWithOriginal(product: ProductDTO): { price?: number; original?: number } {
  const price = product.bestPrice;
  if (price == null) return {};
  const link = product.links.find((l) => l.lastPrice === price && l.originalPrice != null && l.originalPrice > price);
  return { price, original: link?.originalPrice };
}

/**
 * Tổng số tiền đang được giảm: cộng (originalPrice − lastPrice) của mọi link đang sale theo giá gốc sàn báo.
 * Không phải "đã tiết kiệm" (người dùng chưa chắc đã mua) nên giao diện gọi là "Tổng đang giảm".
 */
export function totalDiscount(products: ProductDTO[]): number {
  let sum = 0;
  for (const p of products) {
    for (const l of p.links) {
      if (l.originalPrice != null && l.lastPrice != null && l.originalPrice > l.lastPrice) sum += l.originalPrice - l.lastPrice;
    }
  }
  return sum;
}
