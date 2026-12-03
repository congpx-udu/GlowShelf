import { Schema, model, type InferSchemaType } from 'mongoose';
import { ALERT_TYPES } from '@glowshelf/shared';

const notificationSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  linkId: { type: Schema.Types.ObjectId, ref: 'ProductLink' },
  type: { type: String, enum: ALERT_TYPES, required: true },
  price: Number,
  eventDate: String, // YYYY-MM-DD, cho sale-event
  sentAt: { type: Date, default: () => new Date() },
});

export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification = model('Notification', notificationSchema);
