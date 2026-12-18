const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Checks whether a string is a valid 24-hour HH:mm time string.
 */
export function isValidTimeString(timeStr) {
  return typeof timeStr === 'string' && TIME_REGEX.test(timeStr);
}

/**
 * Returns a new array of checkpoints sorted by start/deadline time, order, and title.
 */
export function sortCheckpoints(checkpoints) {
  return [...(checkpoints || [])].sort((a, b) => {
    const timeA = a.timeSlotStart || a.deadline || '99:99';
    const timeB = b.timeSlotStart || b.deadline || '99:99';
    const timeCmp = timeA.localeCompare(timeB);
    if (timeCmp !== 0) return timeCmp;

    const orderDiff = (a.order ?? 0) - (b.order ?? 0);
    if (orderDiff !== 0) return orderDiff;

    return (a.title || '').localeCompare(b.title || '');
  });
}

/**
 * Formats a checkpoint's time slot or deadline for display.
 */
export function formatTimeSlot(cp) {
  if (!cp) return '';
  if (cp.timeSlotStart && cp.deadline) {
    return `${cp.timeSlotStart} - ${cp.deadline}`;
  }
  if (cp.deadline) {
    return `Due ${cp.deadline}`;
  }
  if (cp.timeSlotStart) {
    return `From ${cp.timeSlotStart}`;
  }
  return '';
}

/**
 * Returns the current local time formatted as HH:mm.
 */
export function getCurrentTimeHHmm(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Determines whether a checkpoint is overdue for a given date.
 */
export function isCheckpointOverdue(cp, dateStr, todayStr, currentTimeHHmm, isCompleted) {
  if (isCompleted || dateStr > todayStr) return false;
  if (dateStr < todayStr) return true;
  if (dateStr === todayStr) {
    return Boolean(
      cp?.deadline &&
      isValidTimeString(cp.deadline) &&
      currentTimeHHmm >= cp.deadline
    );
  }
  return false;
}

/**
 * Returns the browser's IANA timezone identifier or 'UTC'.
 */
export function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Computes completion counts for active checkpoints on a given day.
 */
export function computeDayCompletion(checkpoints, completedMap) {
  const activeCheckpoints = (checkpoints || []).filter((cp) => cp && cp.active !== false);
  const totalCount = activeCheckpoints.length;
  const completedCount = activeCheckpoints.reduce(
    (count, cp) => count + (completedMap?.[cp.id] ? 1 : 0),
    0
  );

  return {
    completedCount,
    totalCount,
    allCompleted: totalCount > 0 && completedCount === totalCount
  };
}
