import { Schema, model, type InferSchemaType } from 'mongoose';
import { CATEGORIES, PRODUCT_STATUSES } from '@glowshelf/shared';

const productSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    brand: String,
    category: { type: String, enum: CATEGORIES, required: true },
    imageUrl: String,
    status: { type: String, enum: PRODUCT_STATUSES, required: true },
    rating: Number,
    notes: String,
    openedAt: String,
    expiryAt: String,
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);

export type ProductDoc = InferSchemaType<typeof productSchema>;
export const Product = model('Product', productSchema);
