import { z } from 'zod';
import { CATEGORIES, PRODUCT_STATUSES } from './enums.ts';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có dạng HH:mm');

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1).max(50),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const productInputSchema = z.object({
  name: z.string().min(1).max(120),
  brand: z.string().optional(),
  category: z.enum(CATEGORIES),
  status: z.enum(PRODUCT_STATUSES),
  imageUrl: z.string().url().optional(),
  rating: z.number().int().min(1).max(5).optional(),
  notes: z.string().max(2000).optional(),
  openedAt: z.string().optional(),
  expiryAt: z.string().optional(),
  tags: z.array(z.string()).max(10).optional(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

/** PATCH: mọi trường tuỳ chọn; trường tuỳ chọn nhận null để xoá giá trị. */
export const productPatchSchema = productInputSchema.partial().extend({
  brand: productInputSchema.shape.brand.nullable(),
  imageUrl: productInputSchema.shape.imageUrl.nullable(),
  rating: productInputSchema.shape.rating.nullable(),
  notes: productInputSchema.shape.notes.nullable(),
  openedAt: productInputSchema.shape.openedAt.nullable(),
  expiryAt: productInputSchema.shape.expiryAt.nullable(),
  tags: productInputSchema.shape.tags.nullable(),
});
export type ProductPatch = z.infer<typeof productPatchSchema>;

export const linkInputSchema = z.object({
  url: z.string().url(),
  targetPrice: z.number().int().positive().optional(),
  alertOnAnyDrop: z.boolean().default(true),
  manualPrice: z.number().int().positive().optional(),
});
export type LinkInput = z.infer<typeof linkInputSchema>;

export const settingsSchema = z.object({
  dropThresholdPct: z.number().min(1).max(90),
  quietStart: hhmm,
  quietEnd: hhmm,
  notifyTelegram: z.boolean(),
  notifyPush: z.boolean(),
});
export type SettingsInput = z.infer<typeof settingsSchema>;
