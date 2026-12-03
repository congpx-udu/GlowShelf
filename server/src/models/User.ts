import { Schema, model, type InferSchemaType } from 'mongoose';

const settingsDef = {
  dropThresholdPct: { type: Number, default: 10 },
  quietStart: { type: String, default: '23:00' },
  quietEnd: { type: String, default: '07:00' },
  notifyTelegram: { type: Boolean, default: true },
  notifyPush: { type: Boolean, default: true },
};

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    telegramChatId: { type: String },
    telegramLinkToken: { type: String, unique: true, sparse: true },
    settings: { type: new Schema(settingsDef, { _id: false }), default: () => ({}) },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
