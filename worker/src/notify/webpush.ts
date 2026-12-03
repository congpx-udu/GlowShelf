import { PushSubscription } from '@glowshelf/server/models';

/** Hợp đồng payload với service worker (web/src/sw.ts). `url` là đường dẫn cùng origin, ví dụ `/sp/<productId>`. */
export type PushPayload = { title: string; body: string; url: string; image?: string };

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

export type WebPushDeps = {
  sendNotification: (sub: Sub, payload: string) => Promise<unknown>;
  log: (...args: unknown[]) => void;
};

export function isWebPushConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
}

async function defaultSendNotification(sub: Sub, payload: string): Promise<unknown> {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) throw new Error('VAPID_* is not set');
  const webpush = await import('web-push');
  return webpush.sendNotification(sub, payload, {
    TTL: 60 * 60 * 12,
    vapidDetails: { subject: VAPID_SUBJECT, publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY },
  });
}

/**
 * Gửi push tới mọi subscription của user. 404/410 (hết hạn) → xoá subscription;
 * lỗi khác → ghi log và tiếp tục (Review Focus 5). Không ném lỗi.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
  deps: Partial<WebPushDeps> = {},
): Promise<{ sent: number; removed: number }> {
  const send = deps.sendNotification ?? defaultSendNotification;
  const log = deps.log ?? console.warn;
  const subs = await PushSubscription.find({ userId }).sort({ _id: 1 }).lean();
  const body = JSON.stringify(payload);
  let sent = 0;
  let removed = 0;
  for (const s of subs) {
    try {
      await send({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, body);
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await PushSubscription.deleteOne({ _id: s._id });
        removed++;
      } else {
        log(`[push] send failed for user ${userId}: status=${status ?? 'n/a'} ${(err as Error).message ?? ''}`);
      }
    }
  }
  return { sent, removed };
}
