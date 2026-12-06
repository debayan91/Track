import { describe, it, expect } from 'vitest';
import { 
  formatLocalDate, 
  parseLocalDate, 
  addDays, 
  calculateStats, 
  getCalendarMonthMatrix 
} from '../utils/dateUtils';

describe('dateUtils', () => {
  it('formats and parses local dates without timezone offsets', () => {
    const d = new Date(2026, 9, 15); // Oct 15 2026
    const formatted = formatLocalDate(d);
    expect(formatted).toBe('2026-10-15');

    const parsed = parseLocalDate('2026-10-15');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(9);
    expect(parsed.getDate()).toBe(15);
  });

  it('adds and subtracts days correctly across month boundaries', () => {
    expect(addDays('2026-10-01', -1)).toBe('2026-09-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('calculates statistics correctly', () => {
    const today = '2026-10-10';
    const startDate = '2026-10-01';

    // Case 1: Today and yesterday checked, along with past days
    const checked = {
      '2026-10-01': true,
      '2026-10-02': true,
      '2026-10-08': true,
      '2026-10-09': true,
      '2026-10-10': true,
      '2026-09-25': true // Before start date, should be ignored
    };

    const stats = calculateStats(checked, startDate, today);
    expect(stats.total).toBe(5);
    expect(stats.last7).toBe(3); // 08, 09, 10
    expect(stats.last30).toBe(5);
    expect(stats.streak).toBe(3); // 10, 09, 08

    // Case 2: Today not yet checked, streak should evaluate from yesterday
    const checkedMidday = {
      '2026-10-08': true,
      '2026-10-09': true
    };
    const statsMidday = calculateStats(checkedMidday, startDate, today);
    expect(statsMidday.streak).toBe(2); // 09, 08

    // Case 3: Neither today nor yesterday checked
    const checkedBroken = {
      '2026-10-07': true
    };
    const statsBroken = calculateStats(checkedBroken, startDate, today);
    expect(statsBroken.streak).toBe(0);
  });

  it('generates complete 7-column calendar month matrix', () => {
    const matrix = getCalendarMonthMatrix(2026, 9, '2026-10-01', '2026-10-15');
    expect(matrix.length % 7).toBe(0);
    const day15 = matrix.find(c => c.dateString === '2026-10-15');
    expect(day15.isToday).toBe(true);
    expect(day15.isFuture).toBe(false);
  });
});
