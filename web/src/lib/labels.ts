import type { Category, Platform, ProductStatus, TrackStatus } from '@glowshelf/shared';
import { CalendarClock, ShieldAlert, CircleCheck, CircleSlash, type LucideIcon } from 'lucide-react';

export const STATUS_LABELS: Record<ProductStatus, string> = {
  'dang-dung': 'Đang dùng',
  het: 'Đã hết',
  'muon-mua': 'Muốn mua',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  skincare: 'Dưỡng da',
  makeup: 'Trang điểm',
  body: 'Cơ thể',
  hair: 'Tóc',
  perfume: 'Nước hoa',
  other: 'Khác',
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  shopee: 'Shopee',
  tiktok: 'TikTok Shop',
  other: 'Link khác',
};

export const TRACK_STATUS_LABELS: Record<TrackStatus, { text: string; icon: LucideIcon }> = {
  ok: { text: 'Đang theo dõi giá', icon: CircleCheck },
  pending: { text: 'Chờ kiểm tra giá', icon: CalendarClock },
  blocked: { text: 'Sàn chặn, nhập giá tay', icon: ShieldAlert },
  unsupported: { text: 'Chưa hỗ trợ tự động, nhập giá tay', icon: CircleSlash },
};

export const SALE_KIND_LABELS: Record<string, string> = {
  'double-day': 'Sale ngày đôi',
  payday: 'Ngày lương',
  'black-friday': 'Black Friday',
  tet: 'Tết',
  custom: 'Sự kiện của bạn',
};
