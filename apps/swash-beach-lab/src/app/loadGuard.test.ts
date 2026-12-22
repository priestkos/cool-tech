import { afterEach, describe, expect, test } from 'bun:test';
import { beginLoad, endLoad, unfinishedLoad } from './loadGuard.ts';

function installStorage() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  return storage;
}

afterEach(() => {
  endLoad();
});

describe('unfinished load guard', () => {
  test('returns null for missing, damaged, or incomplete marks', () => {
    const storage = installStorage();
    expect(unfinishedLoad()).toBe(null);
    storage.setItem('swash.loading.v1', '{nope');
    expect(unfinishedLoad()).toBe(null);
    storage.setItem('swash.loading.v1', JSON.stringify({}));
    expect(unfinishedLoad()).toBe(null);
    storage.setItem('swash.loading.v1', JSON.stringify({ since: 'now' }));
    expect(unfinishedLoad()).toBe(null);
  });

  test('remembers a load that never reached endLoad', () => {
    installStorage();
    beginLoad();
    const mark = unfinishedLoad();
    expect(mark).not.toBe(null);
    expect(typeof mark?.since).toBe('number');
    endLoad();
    expect(unfinishedLoad()).toBe(null);
  });
});
