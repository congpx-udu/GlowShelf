import type { Category, Platform, ProductStatus, TrackStatus } from '@glowshelf/shared';

export type User = { id: string; email: string; name: string };

export type LinkDTO = {
  _id: string;
  productId: string;
  url: string;
  platform: Platform;
  trackStatus: TrackStatus;
  targetPrice?: number;
  alertOnAnyDrop: boolean;
  shopId?: string;
  itemId?: string;
  tiktokProductId?: string;
  tracking: boolean;
  manualPrice?: number;
  lastPrice?: number;
  lowestPrice?: number;
  lastCheckedAt?: string;
  /** Từ snapshot giá mới nhất (API danh sách/chi tiết sản phẩm); có thì badge sale hiện "−x%". */
  originalPrice?: number;
  discountPct?: number;
};

export type ProductDTO = {
  _id: string;
  name: string;
  brand?: string;
  category: Category;
  status: ProductStatus;
  imageUrl?: string;
  rating?: number;
  notes?: string;
  openedAt?: string;
  expiryAt?: string;
  tags?: string[];
  links: LinkDTO[];
  bestPrice?: number;
  onSale: boolean;
};

export type ProductFilters = { status?: ProductStatus; category?: Category; q?: string };
export type PricePoint = { t: string; price: number };
/**
 * Sự kiện lịch: built-in (không có id), do người dùng thêm (custom, có id),
 * hoặc ngày hết hạn sản phẩm (kind 'expiry', có productId; chỉ trả khi gọi theo khoảng from/to).
 */
export type CalendarEventDTO = { date: string; name: string; kind?: string; custom?: boolean; id?: string; productId?: string };
export type SettingsDTO = {
  dropThresholdPct: number;
  quietStart: string;
  quietEnd: string;
  notifyTelegram: boolean;
  notifyPush: boolean;
};
export type SettingsResponse = {
  settings: SettingsDTO;
  telegramConnected: boolean;
  telegramBotUsername?: string;
};
