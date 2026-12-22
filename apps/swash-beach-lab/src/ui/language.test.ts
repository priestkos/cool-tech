import { describe, expect, test } from 'bun:test';
import type { RangeDef } from '../app/settings.ts';
import { quantize, readout, savedLanguage } from './language.ts';

const time: RangeDef = {
  kind: 'range', group: 'light', label: { de: 'Uhrzeit', en: 'Time of day' },
  value: 17.5, min: 0, max: 24, step: 0.05,
};
const haze: RangeDef = {
  kind: 'range', group: 'light', label: { de: 'Dunst', en: 'Haze' },
  value: 0.2, min: 0, max: 1, step: 0.01,
};
const lapse: RangeDef = {
  kind: 'range', group: 'light', label: { de: 'Zeitraffer', en: 'Time lapse' },
  value: 0, min: 0, max: 60, step: 1, unit: 'min/s',
};
const exposure: RangeDef = {
  kind: 'range', group: 'light', label: { de: 'Belichtung', en: 'Exposure' },
  value: 0, min: -2, max: 2, step: 0.1, unit: 'EV',
  format: (v) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)),
};

describe('settings language and readout', () => {
  test('remembers German and treats every other stored value as English', () => {
    expect(savedLanguage(null)).toBe('en');
    expect(savedLanguage({ getItem: () => 'de' } as unknown as Storage)).toBe('de');
    expect(savedLanguage({ getItem: () => 'fr' } as unknown as Storage)).toBe('en');
    expect(savedLanguage({ getItem: () => { throw new Error('blocked'); } } as unknown as Storage)).toBe('en');
  });

  test('quantizes onto the setting grid and clamps to the ends', () => {
    expect(quantize(time, 17.52)).toBe(17.5);
    expect(quantize(time, -3)).toBe(0);
    expect(quantize(time, 30)).toBe(24);
    expect(quantize(haze, 0.333)).toBe(0.33);
  });

  test('writes percents, a German decimal comma, and a true minus', () => {
    expect(readout(haze, 0.2, 'en')).toEqual({ number: '20', unit: '%' });
    expect(readout(lapse, 0, 'en')).toEqual({ number: 'off', unit: '' });
    expect(readout(lapse, 0, 'de')).toEqual({ number: 'aus', unit: '' });
    expect(readout(exposure, -1.5, 'de').number).toBe('−1,5');
    expect(readout(exposure, 0, 'en').number).toBe('0.0');
  });
});
