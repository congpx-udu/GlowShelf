import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PushSubscription } from '@glowshelf/server/models';
import { startMemoryDb } from '../test/memoryDb';
import { sendPushToUser } from './webpush';

let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});

describe('sendPushToUser', () => {
  it('xoá subscription hết hạn (410) và vẫn gửi cho subscription còn lại', async () => {
    const userId = new Types.ObjectId();
    const expired = await PushSubscription.create({
      userId,
      endpoint: 'https://push.example.com/expired',
      keys: { p256dh: 'p1', auth: 'a1' },
    });
    await PushSubscription.create({ userId, endpoint: 'https://push.example.com/alive', keys: { p256dh: 'p2', auth: 'a2' } });

    const sendNotification = vi.fn(async (sub: { endpoint: string }, _payload: string) => {
      if (sub.endpoint.endsWith('/expired')) throw Object.assign(new Error('Gone'), { statusCode: 410 });
      return { statusCode: 201 };
    });
    const payload = { title: 'GlowShelf', body: 'Chạm giá mục tiêu', url: '/sp/abc' };
    const r = await sendPushToUser(String(userId), payload, { sendNotification });

    expect(r).toEqual({ sent: 1, removed: 1 });
    expect(sendNotification).toHaveBeenCalledTimes(2);
    expect(JSON.parse(sendNotification.mock.calls[1]![1])).toEqual(payload);
    expect(await PushSubscription.findById(expired._id)).toBeNull();
    expect(await PushSubscription.countDocuments({ userId })).toBe(1);
  });

  it('lỗi khác (500) chỉ ghi log, không xoá, không ném', async () => {
    const userId = new Types.ObjectId();
    await PushSubscription.create({ userId, endpoint: 'https://push.example.com/flaky', keys: { p256dh: 'p', auth: 'a' } });
    const log = vi.fn();
    const sendNotification = vi.fn(async () => {
      throw Object.assign(new Error('Server error'), { statusCode: 500 });
    });
    const r = await sendPushToUser(String(userId), { title: 't', body: 'b', url: '/' }, { sendNotification, log });
    expect(r).toEqual({ sent: 0, removed: 0 });
    expect(log).toHaveBeenCalled();
    expect(await PushSubscription.countDocuments({ userId })).toBe(1);
  });
});
