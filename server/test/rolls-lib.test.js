// Tests af rullenes datoer (lib/rolls.js), fordi en fejl her sender medarbejderne ud på forkerte dage.
import { describe, expect, it } from 'vitest';
import { isoDate, lastDayOfMonth, rollDays, todayInDenmark } from '../src/lib/rolls.js';

describe('rul', () => {
  it('starter altid den 1., 6., 15. og 24. og slutter dagen før det næste rul', () => {
    expect([1, 2, 3, 4].map((r) => rollDays(r, 2026, 11))).toEqual([
      { from: 1, to: 5 },
      { from: 6, to: 14 },
      { from: 15, to: 23 },
      { from: 24, to: 30 },
    ]);
  });

  it('lader 4. rul slutte med måneden, også i februar og i måneder med 31 dage', () => {
    expect(rollDays(4, 2026, 12)).toEqual({ from: 24, to: 31 });
    expect(rollDays(4, 2026, 2)).toEqual({ from: 24, to: 28 });
    expect(rollDays(4, 2028, 2)).toEqual({ from: 24, to: 29 });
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
