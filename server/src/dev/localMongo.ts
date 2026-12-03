import { mkdirSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
/** Dữ liệu Mongo nhúng, giữ qua các lần khởi động (gitignore). Xoá thư mục `.data/` để làm lại từ đầu. */
export const LOCAL_DB_PATH = resolve(repoRoot, '.data/mongo');
/** Port cố định để `npm run seed:demo` kết nối được vào mongod đang chạy của `dev:local`. */
export const LOCAL_MONGO_PORT = Number(process.env.LOCAL_MONGO_PORT ?? 27027);
export const LOCAL_DB_NAME = 'glowshelf';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * true nếu MỌI host trong URI là loopback (localhost/127.0.0.1/::1). `mongodb+srv://` luôn là từ xa.
 * Dùng để chặn ghi tài khoản demo (mật khẩu công khai) vào DB thật.
 */
export function isLoopbackMongoUri(uri: string): boolean {
  const m = uri.trim().match(/^(mongodb(?:\+srv)?):\/\/(?:[^@/]*@)?([^/?]+)/i);
  if (!m) return false;
  if (m[1]!.toLowerCase() === 'mongodb+srv') return false;
  const hosts = m[2]!.split(',').map((h) => {
    const host = h.startsWith('[') ? h.slice(0, h.indexOf(']') + 1) : h.split(':')[0]!;
    return host.toLowerCase();
  });
  return hosts.length > 0 && hosts.every((h) => LOOPBACK_HOSTS.has(h));
}

/** Seed vào URI này có được phép không: chỉ loopback, trừ khi ALLOW_REMOTE_SEED=1. */
export function canSeedUri(uri: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return isLoopbackMongoUri(uri) || env.ALLOW_REMOTE_SEED === '1';
}

function portOpen(port: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = createConnection({ host: '127.0.0.1', port });
    s.once('connect', () => (s.end(), ok(true)));
    s.once('error', () => ok(false));
  });
}

/** Gọi `ping` + `getCmdLineOpts` (timeout ngắn) để chắc cổng là mongod; trả dbPath của nó. */
async function probeMongod(uri: string): Promise<{ dbPath?: string } | null> {
  const conn = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1500, connectTimeoutMS: 1500 });
  try {
    await conn.asPromise();
    const admin = conn.db!.admin();
    await admin.command({ ping: 1 });
    const opts = (await admin.command({ getCmdLineOpts: 1 })) as { parsed?: { storage?: { dbPath?: string } } };
    return { dbPath: opts.parsed?.storage?.dbPath };
  } catch {
    return null;
  } finally {
    await conn.close().catch(() => {});
  }
}

const samePath = (a: string, b: string) => resolve(a).toLowerCase() === resolve(b).toLowerCase();

const KILL_HINT =
  'Dừng mongod nhúng còn sót: `taskkill /F /IM mongod-x64-win32-8.2.6.exe` (Windows) hoặc `pkill -f "mongod.*\.data/mongo"` (macOS/Linux). ' +
  '/ Stop the leftover embedded mongod with the command above.';

/**
 * Mongo nhúng cho `dev:local` / `seed:demo`. KHÔNG đọc MONGODB_URI (luôn là DB cục bộ ở .data/mongo).
 * - Cổng 27027 đã có mongod dùng đúng .data/mongo (dev:local đang chạy, hoặc mongod mồ côi) -> dùng lại, không tự tắt.
 * - Cổng 27027 bị chương trình khác chiếm -> báo lỗi rõ ràng.
 * - Còn lại khởi động mongod (wiredTiger, dbPath = .data/mongo) và trả kèm hàm stop.
 */
export async function startLocalMongo(): Promise<{ uri: string; stop?: () => Promise<void>; source: string }> {
  const uri = `mongodb://127.0.0.1:${LOCAL_MONGO_PORT}/${LOCAL_DB_NAME}`;
  if (await portOpen(LOCAL_MONGO_PORT)) {
    const probe = await probeMongod(uri);
    if (!probe) {
      throw new Error(
        `Cổng ${LOCAL_MONGO_PORT} đang bị chương trình khác (không phải mongod) chiếm. Đóng chương trình đó hoặc đặt LOCAL_MONGO_PORT khác. ` +
          `/ Port ${LOCAL_MONGO_PORT} is in use by something that is not mongod.`,
      );
    }
    if (probe.dbPath && !samePath(probe.dbPath, LOCAL_DB_PATH)) {
      throw new Error(
        `Cổng ${LOCAL_MONGO_PORT} là một mongod khác (dbPath ${probe.dbPath}), không phải Mongo nhúng của GlowShelf. ` +
          `/ Port ${LOCAL_MONGO_PORT} is another mongod, not GlowShelf's embedded one. ${KILL_HINT}`,
      );
    }
    return { uri, source: `dùng lại mongod đang chạy ở cổng ${LOCAL_MONGO_PORT} (${LOCAL_DB_PATH})` };
  }
  mkdirSync(LOCAL_DB_PATH, { recursive: true });
  let mongod: MongoMemoryServer;
  try {
    mongod = await MongoMemoryServer.create({
      instance: { dbPath: LOCAL_DB_PATH, storageEngine: 'wiredTiger', port: LOCAL_MONGO_PORT, dbName: LOCAL_DB_NAME },
    });
  } catch (err) {
    throw new Error(
      `Không khởi động được Mongo nhúng ở ${LOCAL_DB_PATH} (có thể mongod cũ còn giữ khoá thư mục). ${KILL_HINT}\n${(err as Error).message}`,
    );
  }
  return {
    uri: mongod.getUri(LOCAL_DB_NAME),
    source: `mongod nhúng (${LOCAL_DB_PATH})`,
    // doCleanup=false: giữ nguyên dữ liệu trong .data/mongo.
    stop: async () => void (await mongod.stop({ doCleanup: false })),
  };
}
