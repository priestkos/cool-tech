import { describe, expect, test } from 'bun:test';
import { Settings } from './settings.ts';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    data,
  };
}

describe('beach settings', () => {
  test('starts from defaults when storage is empty or damaged', () => {
    const empty = new Settings(memoryStorage() as unknown as Storage);
    expect(empty.get('time')).toBe(17.5);
    expect(empty.get('quality')).toBe('auto');
    const damaged = new Settings(memoryStorage({ 'swash.settings.v1': '{nope' }) as unknown as Storage);
    expect(damaged.get('volume')).toBe(0.7);
  });

  test('clamps ranges, rejects non-finite values, and ignores unknown choices', () => {
    const settings = new Settings(memoryStorage() as unknown as Storage);
    settings.set('time', 99);
    settings.set('volume', -4);
    settings.set('fov', Number.NaN);
    settings.set('quality', 'cinematic' as never);
    settings.set('scene', 'lagoon');
    expect(settings.get('time')).toBe(24);
    expect(settings.get('volume')).toBe(0);
    expect(settings.get('fov')).toBe(60);
    expect(settings.get('quality')).toBe('auto');
    expect(settings.get('scene')).toBe('lagoon');
  });

  test('coerces numeric strings and boolean toggles', () => {
    const settings = new Settings(memoryStorage() as unknown as Storage);
    settings.set('volume', '0.2' as never);
    settings.set('sound', 0 as never);
    expect(settings.get('volume')).toBe(0.2);
    expect(settings.get('sound')).toBe(false);
  });

  test('holds a visit-only value without writing it over the stored setting', () => {
    const storage = memoryStorage();
    const settings = new Settings(storage as unknown as Storage);
    settings.set('time', 12);
    settings.hold('time', 8);
    expect(settings.get('time')).toBe(8);
    expect(JSON.parse(storage.data.get('swash.settings.v1') ?? '{}')).toEqual({ time: 12 });
    settings.set('time', 9);
    expect(settings.get('time')).toBe(9);
    expect(JSON.parse(storage.data.get('swash.settings.v1') ?? '{}')).toEqual({ time: 9 });
  });

  test('reset restores defaults and leaves the place unchanged', () => {
    const settings = new Settings(memoryStorage() as unknown as Storage);
    settings.set('scene', 'lagoon');
    settings.set('wind', 12);
    settings.reset();
    expect(settings.get('scene')).toBe('lagoon');
    expect(settings.get('wind')).toBe(3.2);
  });

  test('loads only known keys from storage', () => {
    const settings = new Settings(memoryStorage({
      'swash.settings.v1': JSON.stringify({ wind: 40, mystery: 1, quality: 'low' }),
    }) as unknown as Storage);
    expect(settings.get('wind')).toBe(14);
    expect(settings.get('quality')).toBe('low');
  });
});
