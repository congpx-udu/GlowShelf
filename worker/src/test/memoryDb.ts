import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '@glowshelf/server/db';

/** Khởi động Mongo in-memory, kết nối, trả hàm dọn dẹp (giống server/src/test/helpers.ts). */
export async function startMemoryDb(): Promise<() => Promise<void>> {
  const mongod = await MongoMemoryServer.create();
  await connectDb(mongod.getUri());
  return async () => {
    await disconnectDb();
    await mongod.stop();
  };
}
