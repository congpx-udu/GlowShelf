import { connectDb, disconnectDb } from '../db.ts';
import { canSeedUri, startLocalMongo } from './localMongo.ts';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from './seedDemo.ts';

// npm run seed:demo: mặc định seed vào Mongo nhúng của dev:local (.data/mongo).
// Có MONGODB_URI thì chỉ cho phép host loopback; DB từ xa (Atlas...) cần ALLOW_REMOTE_SEED=1 rõ ràng,
// vì tài khoản demo có mật khẩu công khai.
if (process.env.NODE_ENV === 'production') {
  console.error('[seed] seed:demo chỉ dùng cho môi trường dev. / seed:demo is dev-only.');
  process.exit(1);
}

const envUri = process.env.MONGODB_URI;
if (envUri && !canSeedUri(envUri)) {
  console.error(
    '[seed] Từ chối: MONGODB_URI trỏ tới DB không phải máy này (vd. Atlas). Tài khoản demo có mật khẩu công khai, không được tạo trên DB thật.\n' +
      '       Bỏ MONGODB_URI để seed vào Mongo nhúng, hoặc đặt ALLOW_REMOTE_SEED=1 nếu thực sự muốn.\n' +
      '[seed] Refused: MONGODB_URI is not a loopback host. Unset it to seed the embedded DB, or set ALLOW_REMOTE_SEED=1 explicitly.',
  );
  process.exit(1);
}

const mongo = envUri ? { uri: envUri, source: 'MONGODB_URI', stop: undefined } : await startLocalMongo();
let exitCode = 0;
try {
  console.log(`[seed] Mongo: ${mongo.source}`);
  await connectDb(mongo.uri);
  const r = await seedDemo();
  console.log(`[seed] Xong: tài khoản ${r.userCreated ? 'mới tạo' : 'đã có'}, +${r.productsCreated} sản phẩm, +${r.eventsCreated} sự kiện.`);
  console.log(`[seed] Đăng nhập: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
} catch (err) {
  console.error('[seed] Lỗi / Error:', (err as Error).message);
  exitCode = 1;
} finally {
  await disconnectDb().catch(() => {});
  await mongo.stop?.().catch(() => {});
}
process.exit(exitCode);
