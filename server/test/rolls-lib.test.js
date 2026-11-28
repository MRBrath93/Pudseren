import { describe, expect, it } from 'vitest';
import { isoDate, lastDayOfMonth, rollDays, todayInDenmark } from '../src/lib/rolls.js';

describe('rul', () => {
  it('slutter dagen før det næste rul', () => {
    expect(rollDays(15, [1, 6, 15, 24], 2026, 11)).toEqual({ from: 15, to: 23 });
  });

  it('slutter ved månedens udgang, når det er det sidste rul', () => {
    expect(rollDays(24, [1, 6, 15, 24], 2026, 11)).toEqual({ from: 24, to: 30 });
    expect(rollDays(24, [1, 6, 15, 24], 2026, 12)).toEqual({ from: 24, to: 31 });
  });

  it('kender februar i skudår', () => {
    expect(lastDayOfMonth(2028, 2)).toBe(29);
    expect(lastDayOfMonth(2026, 2)).toBe(28);
  });

  it('skriver datoer med foranstillede nuller', () => {
    expect(isoDate(2026, 3, 5)).toBe('2026-03-05');
  });
});

describe('dagens dato', () => {
  it('bruger dansk tid, også lige efter midnat', () => {
    // 23:30 UTC den 23. november er 00:30 den 24. i Danmark.
    expect(todayInDenmark(new Date('2026-11-23T23:30:00Z'))).toBe('2026-11-24');
  });
});
