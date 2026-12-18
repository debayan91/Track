import React from 'react';
import DayCell from './DayCell';
import { getCalendarMonthMatrix } from '../utils/dateUtils';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default function CalendarGrid({
  viewYear,
  viewMonth,
  startDate,
  today,
  checkedDates,
  selectedDate,
  dayProgressMap,
  hasCheckpoints,
  onToggleDate,
  onSelectDate
}) {
  const days = getCalendarMonthMatrix(viewYear, viewMonth, startDate, today);

  return (
    <div className="w-full select-none">
      {/* Weekday headers: Mon-Sun */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2 text-center">
        {WEEKDAYS.map((day) => (
          <div 
            key={day} 
            className="text-[10px] sm:text-xs font-bold text-neutral-400 tracking-wider py-1"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((day) => (
          <DayCell
            key={day.dateString}
            day={day}
            isChecked={Boolean(checkedDates[day.dateString])}
            isSelected={hasCheckpoints && selectedDate === day.dateString}
            checkpointProgress={dayProgressMap?.[day.dateString]}
            hasCheckpoints={hasCheckpoints}
            onToggle={onToggleDate}
            onSelect={onSelectDate}
          />
        ))}
      </div>
    </div>
  );
}
