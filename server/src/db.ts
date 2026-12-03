import mongoose from 'mongoose';

type Cache = { conn?: typeof mongoose; promise?: Promise<typeof mongoose> };
const g = globalThis as unknown as { __glowshelfMongo?: Cache };
const cache: Cache = (g.__glowshelfMongo ??= {});

/** Kết nối Mongo, cache trên globalThis để tái dùng giữa các lần invoke serverless. */
export async function connectDb(uri: string | undefined = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  if (!uri) throw new Error('MONGODB_URI is not set');
  cache.promise ??= mongoose.connect(uri, { bufferCommands: false }).catch((err) => {
    cache.promise = undefined;
    throw err;
  });
  cache.conn = await cache.promise;
  return cache.conn;
}

export async function disconnectDb(): Promise<void> {
  cache.conn = undefined;
  cache.promise = undefined;
  await mongoose.disconnect();
}
