export const PLATFORMS = ['shopee', 'tiktok', 'other'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const CATEGORIES = ['skincare', 'makeup', 'body', 'hair', 'perfume', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRODUCT_STATUSES = ['dang-dung', 'het', 'muon-mua'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const TRACK_STATUSES = ['ok', 'blocked', 'unsupported', 'pending'] as const;
export type TrackStatus = (typeof TRACK_STATUSES)[number];

export const ALERT_TYPES = ['target-hit', 'price-drop', 'sale-event'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];
