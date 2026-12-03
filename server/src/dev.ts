import { serve } from '@hono/node-server';
import { createApp } from './app';
import { connectDb, disconnectDb } from './db';
import { applyDevDefaults, warnDevDefaults } from './dev/devEnv';

// Server dev cục bộ: web (Vite, port 5173) proxy /api -> http://localhost:3000.
// `--local` (npm run dev:local): không cần cài MongoDB; nếu chưa đặt MONGODB_URI thì dùng Mongo nhúng
// lưu ở .data/mongo, và tạo tài khoản demo nếu chưa có.
const port = Number(process.env.PORT ?? 3000);
const local = process.argv.includes('--local');

warnDevDefaults(applyDevDefaults());

let uri = process.env.MONGODB_URI;
let stopMongo: (() => Promise<void>) | undefined;
if (local) {
  const { localMongoUri } = await import('./dev/localMongo');
  const mongo = await localMongoUri();
  console.log(`[dev:local] Mongo: ${mongo.source}`);
  uri = mongo.uri;
  stopMongo = mongo.stop;
}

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
const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`GlowShelf API: http://localhost:${info.port}`);
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close();
  await disconnectDb().catch(() => {});
  await stopMongo?.().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
