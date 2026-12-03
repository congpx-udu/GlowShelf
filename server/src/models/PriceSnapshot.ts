import { Schema, model, type InferSchemaType } from 'mongoose';

const priceSnapshotSchema = new Schema({
  linkId: { type: Schema.Types.ObjectId, ref: 'ProductLink', required: true, index: true },
  price: { type: Number, required: true },
  originalPrice: Number,
  discountPct: Number,
  checkedAt: { type: Date, default: () => new Date() },
});
// Lịch sử/giá mới nhất/baseline của bot đều lọc theo linkId và sắp theo checkedAt giảm dần.
priceSnapshotSchema.index({ linkId: 1, checkedAt: -1 });
// TTL 180 ngày
priceSnapshotSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 15552000 });

export type PriceSnapshotDoc = InferSchemaType<typeof priceSnapshotSchema>;
export const PriceSnapshot = model('PriceSnapshot', priceSnapshotSchema);
