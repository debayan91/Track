/**
 * Utility functions for local timezone-safe date manipulation.
 * Avoids any UTC off-by-one errors by formatting as local YYYY-MM-DD.
 */

export function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr) {
  if (!dateStr) return new Date();
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function getTodayString() {
  return formatLocalDate(new Date());
}

export function addDays(dateStr, days) {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatLocalDate(d);
}

export function isDateBefore(dateA, dateB) {
  return dateA < dateB;
}

export function isDateAfter(dateA, dateB) {
  return dateA > dateB;
}

export function isDateEqual(dateA, dateB) {
  return dateA === dateB;
}

/**
 * Returns month matrix for calendar view.
 * 7 columns (Mon-Sun).
 * Each cell: { dateString, dayNumber, isCurrentMonth, isBeforeStart, isToday, isFuture, isPast }
 */
export function getCalendarMonthMatrix(year, month, startDateStr, todayStr) {
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  // JavaScript getDay(): 0 is Sunday, 1 is Monday ... 6 is Saturday
  // We align with Mon = 0, Sun = 6
  let startingDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startingDayOfWeek === -1) startingDayOfWeek = 6;

  const totalDays = lastDayOfMonth.getDate();
  const days = [];

  // Previous month trailing days
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startingDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const d = new Date(year, month - 1, dayNum);
    const dateStr = formatLocalDate(d);
    days.push({
      dateString: dateStr,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isBeforeStart: dateStr < startDateStr,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
      isPast: dateStr < todayStr
    });
  }

  // Current month days
  for (let i = 1; i <= totalDays; i++) {
    const d = new Date(year, month, i);
    const dateStr = formatLocalDate(d);
    days.push({
      dateString: dateStr,
      dayNumber: i,
      isCurrentMonth: true,
      isBeforeStart: dateStr < startDateStr,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
      isPast: dateStr < todayStr
    });
  }

  // Next month leading days to complete full week rows (multiple of 7)
  const remaining = (7 - (days.length % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month + 1, i);
    const dateStr = formatLocalDate(d);
    days.push({
      dateString: dateStr,
      dayNumber: i,
      isCurrentMonth: false,
      isBeforeStart: dateStr < startDateStr,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
      isPast: dateStr < todayStr
    });
  }

  return days;
}

/**
 * Calculates statistics according to specifications:
 * Evaluates strictly between startDate and today (inclusive).
 * 1. Total Days: Count of checked days.
 * 2. Last 7 Days: Checked days in [today - 6, today].
 * 3. Last 30 Days: Checked days in [today - 29, today].
 * 4. Current Streak: Consecutive checked days ending at today. If today not checked, ending at yesterday.
 */
export function calculateStats(checkedDatesMap, startDateStr, todayStr) {
  if (!checkedDatesMap || !startDateStr || !todayStr) {
    return { total: 0, last7: 0, last30: 0, streak: 0 };
  }

  // Total checked days in [startDate, today]
  let total = 0;
  for (const [dateStr, isChecked] of Object.entries(checkedDatesMap)) {
    if (isChecked && dateStr >= startDateStr && dateStr <= todayStr) {
      total++;
    }
  }

  // Last 7 Days: [today - 6, today]
  let last7 = 0;
  for (let i = 0; i < 7; i++) {
    const dStr = addDays(todayStr, -i);
    if (dStr >= startDateStr && checkedDatesMap[dStr]) {
      last7++;
    }
  }

  // Last 30 Days: [today - 29, today]
  let last30 = 0;
  for (let i = 0; i < 30; i++) {
    const dStr = addDays(todayStr, -i);
    if (dStr >= startDateStr && checkedDatesMap[dStr]) {
      last30++;
    }
  }

  // Current Streak
  // Consecutive checked days ending at today.
  // If today is not yet checked, count consecutive checked days ending at yesterday.
  // If neither today nor yesterday is checked, streak is 0.
  let streak = 0;
  const isTodayChecked = Boolean(checkedDatesMap[todayStr]);
  const yesterdayStr = addDays(todayStr, -1);
  const isYesterdayChecked = Boolean(checkedDatesMap[yesterdayStr]);

  let streakStartPoint = null;
  if (isTodayChecked) {
    streakStartPoint = todayStr;
  } else if (isYesterdayChecked && yesterdayStr >= startDateStr) {
    streakStartPoint = yesterdayStr;
  }

  if (streakStartPoint) {
    let curr = streakStartPoint;
    while (curr >= startDateStr && checkedDatesMap[curr]) {
      streak++;
      curr = addDays(curr, -1);
    }
  }

  return { total, last7, last30, streak };
}
