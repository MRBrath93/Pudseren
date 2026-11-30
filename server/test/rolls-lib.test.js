import { describe, expect, it } from 'vitest';
import { isoDate, lastDayOfMonth, rollDays, todayInDenmark } from '../src/lib/rolls.js';

describe('rul', () => {
  it('deler november ligeligt mellem fire rul', () => {
    expect([1, 2, 3, 4].map((r) => rollDays(r, 4, 2026, 11))).toEqual([
      { from: 1, to: 7 },
      { from: 8, to: 15 },
      { from: 16, to: 22 },
      { from: 23, to: 30 },
    ]);
  });

  it('starter altid den 1. og slutter altid den sidste dag i måneden', () => {
    for (const [year, month] of [[2026, 2], [2028, 2], [2026, 12]]) {
      expect(rollDays(1, 4, year, month).from).toBe(1);
      expect(rollDays(4, 4, year, month).to).toBe(lastDayOfMonth(year, month));
    }
  });

  it('giver rullene næsten lige mange dage, højst én dags forskel', () => {
    const lengths = [1, 2, 3, 4].map((r) => {
      const { from, to } = rollDays(r, 4, 2026, 12);
      return to - from + 1;
    });
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(1);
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
