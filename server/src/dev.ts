import { serve } from '@hono/node-server';
import { createApp } from './app';
import { connectDb, disconnectDb } from './db';
import { applyDevDefaults, warnDevDefaults } from './dev/devEnv';

// Server dev cục bộ: web (Vite, port 5173) proxy /api -> http://localhost:3000.
// `--local` (npm run dev:local): LUÔN dùng Mongo nhúng lưu ở .data/mongo (bỏ qua MONGODB_URI, để tài khoản demo
// mật khẩu công khai không bao giờ bị tạo trên DB thật) và tạo tài khoản demo nếu chưa có.
// Dùng DB thật (MONGODB_URI) thì chạy `npm run dev -w server`.
const port = Number(process.env.PORT ?? 3000);
const local = process.argv.includes('--local');

warnDevDefaults(applyDevDefaults());

let uri = process.env.MONGODB_URI;
let stopMongo: (() => Promise<void>) | undefined;
if (local) {
  if (uri) console.log('[dev:local] Bỏ qua MONGODB_URI, dùng Mongo nhúng (.data/mongo). DB thật: `npm run dev -w server`.');
  const { startLocalMongo } = await import('./dev/localMongo');
  const mongo = await startLocalMongo();
  console.log(`[dev:local] Mongo: ${mongo.source}`);
  uri = mongo.uri;
  stopMongo = mongo.stop;
}

let closing = false;
let server: ReturnType<typeof serve> | undefined;
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  server?.close();
  await disconnectDb().catch(() => {});
  await stopMongo?.().catch(() => {});
  process.exit(code);
}
// SIGINT = Ctrl+C, SIGTERM = kill (POSIX), SIGBREAK = Ctrl+Break / đóng cửa sổ console trên Windows.
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK'] as const) process.on(sig, () => void shutdown(0));

try {
  await connectDb(uri);

  if (local) {
    const { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } = await import('./dev/seedDemo');
    const r = await seedDemo();
    if (r.userCreated || r.productsCreated || r.eventsCreated) {
      console.log(`[dev:local] Đã tạo dữ liệu demo: +${r.productsCreated} sản phẩm, +${r.eventsCreated} sự kiện.`);
    }
    console.log(`[dev:local] Tài khoản demo: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  }

  const app = createApp();
  server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(`GlowShelf API: http://localhost:${info.port}`);
  });
  // Lỗi listen (vd. cổng 3000 đang bận) phải đi qua shutdown để tắt mongod nhúng, không crash bỏ lại nó.
  server.on('error', (err: NodeJS.ErrnoException) => {
    console.error(
      err.code === 'EADDRINUSE'
        ? `[dev] Cổng ${port} đang bận (có thể một API khác đang chạy). Tắt nó hoặc đặt PORT khác. / Port ${port} is in use.`
        : err,
    );
    void shutdown(1);
  });
} catch (err) {
  console.error(err);
  await shutdown(1);
}
