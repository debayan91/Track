export interface CheckpointRecord {
  id: string;
  title: string;
  timeSlotStart?: string;
  deadline?: string;
  notify: boolean;
  active: boolean;
  order: number;
}

export interface ZonedDateTime {
  dateStr: string;
  timeStr: string;
}

const INVALID_TOKEN_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

function formatPartsForZone(now: Date, timeZone: string): Intl.DateTimeFormatPart[] {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
}

/**
 * Formats a Date into YYYY-MM-DD and HH:mm strings in the requested IANA time zone,
 * falling back to UTC if the time zone is empty or invalid.
 */
export function getZonedDateAndTime(now: Date, timeZone: string): ZonedDateTime {
  let parts: Intl.DateTimeFormatPart[];
  const candidateZone = typeof timeZone === 'string' && timeZone.trim() ? timeZone.trim() : 'UTC';
  try {
    parts = formatPartsForZone(now, candidateZone);
  } catch {
    parts = formatPartsForZone(now, 'UTC');
  }

  const lookup: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      lookup[part.type] = part.value;
    }
  }

  const hour = lookup.hour === '24' ? '00' : lookup.hour;
  return {
    dateStr: `${lookup.year}-${lookup.month}-${lookup.day}`,
    timeStr: `${hour}:${lookup.minute}`,
  };
}

/**
 * Validates whether a value is a 24-hour HH:mm string (00:00 through 23:59).
 */
export function isValidHHmm(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Filters active, notify-enabled checkpoints whose deadline has been reached and
 * that have neither been completed nor already notified.
 */
export function findDueUnnotifiedCheckpoints(
  checkpoints: CheckpointRecord[],
  completedMap: Record<string, boolean> | undefined,
  notifiedMap: Record<string, boolean> | undefined,
  currentTimeHHmm: string,
): CheckpointRecord[] {
  return checkpoints.filter(
    (cp) =>
      cp.active === true &&
      cp.notify === true &&
      isValidHHmm(cp.deadline) &&
      currentTimeHHmm >= cp.deadline &&
      completedMap?.[cp.id] !== true &&
      notifiedMap?.[cp.id] !== true,
  );
}

/**
 * Collects FCM registration tokens that failed with permanently invalid token error codes.
 */
export function classifyInvalidTokens(
  tokens: string[],
  responses: Array<{ success: boolean; error?: { code?: string } }>,
): string[] {
  const invalid: string[] = [];
  for (let i = 0; i < responses.length && i < tokens.length; i += 1) {
    const res = responses[i];
    if (!res.success && res.error?.code && INVALID_TOKEN_ERROR_CODES.has(res.error.code)) {
      invalid.push(tokens[i]);
    }
  }
  return invalid;
}
