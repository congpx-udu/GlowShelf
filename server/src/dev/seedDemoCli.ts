import { connectDb, disconnectDb } from '../db';
import { localMongoUri } from './localMongo';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from './seedDemo';

// npm run seed:demo: dùng MONGODB_URI nếu có, không thì Mongo nhúng của dev:local (.data/mongo).
if (process.env.NODE_ENV === 'production') {
  console.error('seed:demo chỉ dùng cho môi trường dev.');
  process.exit(1);
}
const mongo = await localMongoUri();
console.log(`[seed] Mongo: ${mongo.source}`);
await connectDb(mongo.uri);
const r = await seedDemo();
console.log(`[seed] Xong: tài khoản ${r.userCreated ? 'mới tạo' : 'đã có'}, +${r.productsCreated} sản phẩm, +${r.eventsCreated} sự kiện.`);
console.log(`[seed] Đăng nhập: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
await disconnectDb();
await mongo.stop?.();
