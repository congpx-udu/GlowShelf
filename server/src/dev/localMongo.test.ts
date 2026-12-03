import { createServer, type Server } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { canSeedUri, isLoopbackMongoUri } from './localMongo.ts';

describe('isLoopbackMongoUri / canSeedUri', () => {
  it('từ chối Atlas mongodb+srv', () => {
    const atlas = 'mongodb+srv://user:p%40ss@cluster0.abcde.mongodb.net/glowshelf?retryWrites=true&w=majority';
    expect(isLoopbackMongoUri(atlas)).toBe(false);
    expect(canSeedUri(atlas, {})).toBe(false);
  });

  it('từ chối host từ xa và replica set lẫn host từ xa', () => {
    expect(canSeedUri('mongodb://db.example.com:27017/glowshelf', {})).toBe(false);
    expect(canSeedUri('mongodb://localhost:27017,db.example.com:27017/x?replicaSet=rs0', {})).toBe(false);
    expect(canSeedUri('mongodb://localhost.evil.com/x', {})).toBe(false);
    expect(canSeedUri('not a uri', {})).toBe(false);
  });

  it('cho phép localhost / 127.0.0.1 / ::1 (kể cả có user:pass)', () => {
    expect(canSeedUri('mongodb://localhost:27017/glowshelf', {})).toBe(true);
    expect(canSeedUri('mongodb://127.0.0.1:27027/glowshelf', {})).toBe(true);
    expect(canSeedUri('mongodb://u:p@[::1]:27017/glowshelf', {})).toBe(true);
    expect(canSeedUri('mongodb://127.0.0.1:27017,localhost:27018/x?replicaSet=rs0', {})).toBe(true);
  });

  it('ALLOW_REMOTE_SEED=1 cho phép DB từ xa (chỉ khi đặt đúng "1")', () => {
    const atlas = 'mongodb+srv://u:p@cluster0.abcde.mongodb.net/glowshelf';
    expect(canSeedUri(atlas, { ALLOW_REMOTE_SEED: '1' })).toBe(true);
    expect(canSeedUri(atlas, { ALLOW_REMOTE_SEED: 'true' })).toBe(false);
  });
});

describe('startLocalMongo', () => {
  let server: Server | undefined;
  afterAll(() => server?.close());

  it('báo lỗi rõ ràng khi cổng bị chương trình không phải mongod chiếm', async () => {
    server = createServer((s) => s.end());
    const port = await new Promise<number>((ok) => server!.listen(0, '127.0.0.1', () => ok((server!.address() as { port: number }).port)));
    process.env.LOCAL_MONGO_PORT = String(port);
    // Import sau khi đặt LOCAL_MONGO_PORT (hằng số đọc lúc nạp module).
    const { startLocalMongo } = await import(`./localMongo?port=${port}`);
    await expect(startLocalMongo()).rejects.toThrow(new RegExp(`Cổng ${port}.*không phải mongod`));
    delete process.env.LOCAL_MONGO_PORT;
  }, 15_000);
});
