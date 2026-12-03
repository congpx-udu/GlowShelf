import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Hono } from 'hono';
import { connectDb, disconnectDb } from '../db.ts';

/** Khởi động Mongo in-memory, kết nối, trả hàm dọn dẹp. */
export async function startMemoryDb(): Promise<() => Promise<void>> {
  const mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
  return async () => {
    await disconnectDb();
    await mongod.stop();
  };
}

/** Đăng ký tài khoản mới và trả về giá trị header Cookie. */
export async function registerAndLogin(
  app: Hono,
  email = `user${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`,
): Promise<string> {
  const res = await app.request('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123', name: 'Test' }),
  });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${await res.text()}`);
  return (res.headers.get('set-cookie') ?? '').split(';')[0]!;
}
