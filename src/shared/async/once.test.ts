import { faker } from '@faker-js/faker';
import { once } from '#src/shared/async/once.ts';
import { vi, expect, describe, test as it } from 'vitest';

describe('once', () => {
  it('loads nothing until it is called, then once for every call', async () => {
    const value = { id: faker.string.uuid() };
    const load = vi.fn<() => Promise<typeof value>>(() => Promise.resolve(value));
    const loadOnce = once(load);

    expect(load).not.toHaveBeenCalled();
    expect(await Promise.all([loadOnce(), loadOnce()])).toStrictEqual([value, value]);
    expect(await loadOnce()).toBe(value);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
