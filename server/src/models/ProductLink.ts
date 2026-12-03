import { Schema, model, type InferSchemaType } from 'mongoose';
import { PLATFORMS, TRACK_STATUSES } from '@glowshelf/shared';

const productLinkSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    platform: { type: String, enum: PLATFORMS, required: true },
    url: { type: String, required: true },
    resolvedUrl: String,
    // id đã parse từ URL: Shopee dùng shopId/itemId, TikTok dùng tiktokProductId (id sản phẩm TikTok, không phải productId của Product)
    shopId: String,
    itemId: String,
    tiktokProductId: String,
    tracking: { type: Boolean, default: true },
    targetPrice: Number,
    alertOnAnyDrop: { type: Boolean, default: true },
    manualPrice: Number,
    lastPrice: Number,
    lowestPrice: Number,
    lastCheckedAt: Date,
    trackStatus: { type: String, enum: TRACK_STATUSES, default: 'pending' },
    // Bot: mốc price-drop đang giữ (báo bị hoãn vì giờ im lặng/gửi lỗi), để giá giảm tiếp không tự thành mốc mới.
    pendingDropBaseline: Number,
    // Bot: giá lạ (< 40% lastPrice) chờ xác nhận ở lượt sau.
    suspectPrice: Number,
    suspectAt: Date,
  },
  { timestamps: true },
);
productLinkSchema.index({ userId: 1 });
productLinkSchema.index({ trackStatus: 1 });

export type ProductLinkDoc = InferSchemaType<typeof productLinkSchema>;
export const ProductLink = model('ProductLink', productLinkSchema);
