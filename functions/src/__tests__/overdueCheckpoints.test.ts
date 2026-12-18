import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CheckpointRecord,
  classifyInvalidTokens,
  findDueUnnotifiedCheckpoints,
  getZonedDateAndTime,
  isValidHHmm,
} from '../overdueCheckpoints.js';

describe('getZonedDateAndTime', () => {
  it('formats date and time in Asia/Kolkata (+05:30)', () => {
    const utcDate = new Date('2026-06-15T19:00:00.000Z');
    const result = getZonedDateAndTime(utcDate, 'Asia/Kolkata');
    assert.deepEqual(result, {
      dateStr: '2026-06-16',
      timeStr: '00:30',
    });
  });

  it('formats date and time in America/New_York (EDT -04:00)', () => {
    const utcDate = new Date('2026-06-15T02:15:00.000Z');
    const result = getZonedDateAndTime(utcDate, 'America/New_York');
    assert.deepEqual(result, {
      dateStr: '2026-06-14',
      timeStr: '22:15',
    });
  });

  it('falls back to UTC when timezone is invalid or empty', () => {
    const utcDate = new Date('2026-06-15T00:05:00.000Z');
    assert.deepEqual(getZonedDateAndTime(utcDate, 'Invalid/Zone'), {
      dateStr: '2026-06-15',
      timeStr: '00:05',
    });
    assert.deepEqual(getZonedDateAndTime(utcDate, ''), {
      dateStr: '2026-06-15',
      timeStr: '00:05',
    });
  });
});

describe('isValidHHmm', () => {
  it('accepts valid 24-hour HH:mm strings and rejects invalid ones', () => {
    assert.equal(isValidHHmm('00:00'), true);
    assert.equal(isValidHHmm('23:59'), true);
    assert.equal(isValidHHmm('24:00'), false);
    assert.equal(isValidHHmm('9:00'), false);
    assert.equal(isValidHHmm('12:60'), false);
    assert.equal(isValidHHmm(undefined), false);
  });
});

describe('findDueUnnotifiedCheckpoints', () => {
  const baseCheckpoints: CheckpointRecord[] = [
    { id: 'overdue', title: 'Overdue Task', deadline: '09:00', notify: true, active: true, order: 1 },
    { id: 'exact', title: 'Exact Deadline Task', deadline: '10:00', notify: true, active: true, order: 2 },
    { id: 'future', title: 'Before Deadline Task', deadline: '11:00', notify: true, active: true, order: 3 },
    { id: 'completed', title: 'Completed Task', deadline: '08:00', notify: true, active: true, order: 4 },
    { id: 'notified', title: 'Already Notified Task', deadline: '08:30', notify: true, active: true, order: 5 },
    { id: 'silent', title: 'Notify False Task', deadline: '08:00', notify: false, active: true, order: 6 },
    { id: 'inactive', title: 'Inactive Task', deadline: '08:00', notify: true, active: false, order: 7 },
    { id: 'no-deadline', title: 'Missing Deadline', notify: true, active: true, order: 8 },
  ];

  it('returns only active, notify-enabled, due, uncompleted, unnotified checkpoints', () => {
    const due = findDueUnnotifiedCheckpoints(
      baseCheckpoints,
      { completed: true },
      { notified: true },
      '10:00',
    );

    assert.deepEqual(
      due.map((cp) => cp.id),
      ['overdue', 'exact'],
    );
  });
});

describe('classifyInvalidTokens', () => {
  it('returns only tokens with unregistered or invalid registration token errors', () => {
    const tokens = ['tok-ok', 'tok-unreg', 'tok-invalid', 'tok-transient'];
    const responses = [
      { success: true },
      { success: false, error: { code: 'messaging/registration-token-not-registered' } },
      { success: false, error: { code: 'messaging/invalid-registration-token' } },
      { success: false, error: { code: 'messaging/internal-error' } },
    ];

    assert.deepEqual(classifyInvalidTokens(tokens, responses), ['tok-unreg', 'tok-invalid']);
  });
});
