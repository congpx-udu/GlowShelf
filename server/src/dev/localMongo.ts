import { mkdirSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
/** Dữ liệu Mongo nhúng, giữ qua các lần khởi động (gitignore). Xoá thư mục `.data/` để làm lại từ đầu. */
export const LOCAL_DB_PATH = resolve(repoRoot, '.data/mongo');
/** Port cố định để `npm run seed:demo` kết nối được vào mongod đang chạy của `dev:local`. */
export const LOCAL_MONGO_PORT = Number(process.env.LOCAL_MONGO_PORT ?? 27027);
export const LOCAL_DB_NAME = 'glowshelf';

function portOpen(port: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = createConnection({ host: '127.0.0.1', port });
    s.once('connect', () => (s.end(), ok(true)));
    s.once('error', () => ok(false));
  });
}

/**
 * URI Mongo cho chạy cục bộ: MONGODB_URI nếu đã đặt; nếu mongod nhúng đang chạy (port cố định) thì dùng lại;
 * không thì khởi động mongod nhúng (wiredTiger, dbPath = .data/mongo) và trả kèm hàm stop.
 */
export async function localMongoUri(): Promise<{ uri: string; stop?: () => Promise<void>; source: string }> {
  if (process.env.MONGODB_URI) return { uri: process.env.MONGODB_URI, source: 'MONGODB_URI' };
  const existing = `mongodb://127.0.0.1:${LOCAL_MONGO_PORT}/${LOCAL_DB_NAME}`;
  if (await portOpen(LOCAL_MONGO_PORT)) return { uri: existing, source: `mongod đang chạy ở port ${LOCAL_MONGO_PORT}` };
  mkdirSync(LOCAL_DB_PATH, { recursive: true });
  const mongod = await MongoMemoryServer.create({
    instance: { dbPath: LOCAL_DB_PATH, storageEngine: 'wiredTiger', port: LOCAL_MONGO_PORT, dbName: LOCAL_DB_NAME },
  });
  return {
    uri: mongod.getUri(LOCAL_DB_NAME),
    source: `mongod nhúng (${LOCAL_DB_PATH})`,
    // doCleanup=false: giữ nguyên dữ liệu trong .data/mongo.
    stop: async () => void (await mongod.stop({ doCleanup: false })),
  };
}
