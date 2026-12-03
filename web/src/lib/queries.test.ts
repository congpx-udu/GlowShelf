import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { createQueryClient, meKey } from './queries';

describe('createQueryClient', () => {
  it('clears me when a mutation fails with 401', async () => {
    const client = createQueryClient();
    client.setQueryData(meKey, { id: '1', email: 'a@b.c', name: 'A' });
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: async () => {
          throw new ApiError(401, 'unauthorized');
        },
      })
      .execute(undefined)
      .catch(() => undefined);
    expect(client.getQueryData(meKey)).toBeNull();
  });

  it('keeps me when a mutation fails with another status', async () => {
    const client = createQueryClient();
    const me = { id: '1', email: 'a@b.c', name: 'A' };
    client.setQueryData(meKey, me);
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: async () => {
          throw new ApiError(409, 'email-taken');
        },
      })
      .execute(undefined)
      .catch(() => undefined);
    expect(client.getQueryData(meKey)).toEqual(me);
  });
});
