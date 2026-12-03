import { Schema, model, type InferSchemaType } from 'mongoose';

// Chỉ lưu sự kiện do người dùng thêm; sự kiện có sẵn được tính ở shared/saleCalendar.
const saleEventSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  name: { type: String, required: true },
});

export type SaleEventDoc = InferSchemaType<typeof saleEventSchema>;
export const SaleEvent = model('SaleEvent', saleEventSchema);
