import { describe, it, expect } from 'vitest';
import {
  isValidTimeString,
  sortCheckpoints,
  formatTimeSlot,
  getCurrentTimeHHmm,
  isCheckpointOverdue,
  computeDayCompletion
} from '../utils/checkpointUtils';

describe('checkpointUtils', () => {
  it('validates 24-hour HH:mm time strings', () => {
    expect(isValidTimeString('00:00')).toBe(true);
    expect(isValidTimeString('09:30')).toBe(true);
    expect(isValidTimeString('23:59')).toBe(true);
    expect(isValidTimeString('24:00')).toBe(false);
    expect(isValidTimeString('9:30')).toBe(false);
    expect(isValidTimeString('12:60')).toBe(false);
    expect(isValidTimeString('')).toBe(false);
    expect(isValidTimeString(null)).toBe(false);
  });

  it('sorts checkpoints by timeSlotStart, deadline fallback, then order', () => {
    const items = [
      { id: 'c', title: 'Evening', timeSlotStart: '', deadline: '20:00', order: 0 },
      { id: 'b', title: 'Second Unslotted', timeSlotStart: '', deadline: '', order: 2 },
      { id: 'a', title: 'Morning', timeSlotStart: '07:00', deadline: '08:00', order: 5 },
      { id: 'd', title: 'First Unslotted', timeSlotStart: '', deadline: '', order: 1 }
    ];

    const sorted = sortCheckpoints(items);
    expect(sorted.map((c) => c.id)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('formats time slots and deadlines clearly', () => {
    expect(formatTimeSlot({ timeSlotStart: '09:00', deadline: '11:00' })).toBe('09:00 - 11:00');
    expect(formatTimeSlot({ timeSlotStart: '', deadline: '18:00' })).toBe('Due 18:00');
    expect(formatTimeSlot({ timeSlotStart: '08:00', deadline: '' })).toBe('From 08:00');
    expect(formatTimeSlot({ timeSlotStart: '', deadline: '' })).toBe('');
  });

  it('formats current time as HH:mm', () => {
    const d = new Date(2026, 11, 18, 9, 5);
    expect(getCurrentTimeHHmm(d)).toBe('09:05');
  });

  it('detects overdue checkpoints accurately across past, today, and future dates', () => {
    const cp = { id: '1', deadline: '18:00' };
    expect(isCheckpointOverdue(cp, '2026-12-18', '2026-12-18', '17:59', false)).toBe(false);
    expect(isCheckpointOverdue(cp, '2026-12-18', '2026-12-18', '18:00', false)).toBe(true);
    expect(isCheckpointOverdue(cp, '2026-12-18', '2026-12-18', '19:00', true)).toBe(false);
    expect(isCheckpointOverdue(cp, '2026-12-17', '2026-12-18', '08:00', false)).toBe(true);
    expect(isCheckpointOverdue(cp, '2026-12-19', '2026-12-18', '23:00', false)).toBe(false);
  });

  it('computes day completion for active checkpoints only', () => {
    const cps = [
      { id: '1', active: true },
      { id: '2', active: true },
      { id: '3', active: false }
    ];
    expect(computeDayCompletion(cps, { '1': true })).toEqual({
      completedCount: 1,
      totalCount: 2,
      allCompleted: false
    });
    expect(computeDayCompletion(cps, { '1': true, '2': true })).toEqual({
      completedCount: 2,
      totalCount: 2,
      allCompleted: true
    });
    expect(computeDayCompletion([], {})).toEqual({
      completedCount: 0,
      totalCount: 0,
      allCompleted: false
    });
  });
});
