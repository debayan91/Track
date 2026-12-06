import React from 'react';

export default function DayCell({
  day,
  isChecked,
  onToggle
}) {
  const { dateString, dayNumber, isCurrentMonth, isBeforeStart, isToday, isFuture, isPast } = day;

  // If before start date or not current month, render recessed/disabled
  if (isBeforeStart) {
    return (
      <div 
        className="aspect-square flex items-center justify-center rounded-sm bg-neutral-50 text-neutral-300 text-xs select-none cursor-not-allowed"
        title={`${dateString} (Before Start Date)`}
      >
        <span className="opacity-40">{dayNumber}</span>
      </div>
    );
  }

  // Future days are strictly unclickable/disabled
  if (isFuture) {
    return (
      <div 
        className={`aspect-square flex items-center justify-center rounded-sm border border-neutral-200 bg-white select-none cursor-not-allowed ${
          isCurrentMonth ? 'text-neutral-400' : 'text-neutral-200 bg-neutral-50/50'
        }`}
        title={`${dateString} (Future)`}
      >
        <span className="text-xs font-medium">{dayNumber}</span>
      </div>
    );
  }

  // Clickable states: startDate <= date <= today
  // Checked state: Solid bright red (#E60000) with crisp white checkmark centered inside
  if (isChecked) {
    return (
      <button
        type="button"
        onClick={() => onToggle(dateString)}
        className="aspect-square w-full flex items-center justify-center rounded-sm bg-[#E60000] text-white shadow-xs hover:bg-[#d40000] active:scale-95 transition-all select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-red-600 relative group"
        title={`${dateString} (Completed) - Click to uncheck`}
        aria-label={`${dateString} completed`}
      >
        {/* Crisp checkmark */}
        <svg 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="3.5" 
          strokeLinecap="round" 
          strokeLinejoin="round" 
          className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-xs"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span className="absolute bottom-0.5 right-1 text-[9px] font-bold text-white/80 group-hover:opacity-100 sm:text-[10px]">
          {dayNumber}
        </span>
      </button>
    );
  }

  // Today (Unchecked): Crisp white cell with a distinct thin black border so it stands out as active
  if (isToday) {
    return (
      <button
        type="button"
        onClick={() => onToggle(dateString)}
        className="aspect-square w-full flex flex-col items-center justify-center rounded-sm bg-white border-2 border-black text-black font-bold text-sm sm:text-base hover:bg-neutral-50 active:scale-95 transition-all select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-black relative shadow-xs"
        title={`${dateString} (Today - Click to complete)`}
        aria-label={`${dateString} today uncompleted`}
      >
        <span>{dayNumber}</span>
        <span className="text-[8px] sm:text-[9px] tracking-wider uppercase font-semibold text-neutral-500 -mt-0.5">
          TODAY
        </span>
      </button>
    );
  }

  // Past Unchecked (Missed): Dull dark gray (#3A3A3A / #404040) with muted text
  // Can still be retroactively checked if desired
  return (
    <button
      type="button"
      onClick={() => onToggle(dateString)}
      className="aspect-square w-full flex items-center justify-center rounded-sm bg-[#3A3A3A] text-neutral-300 font-medium text-xs sm:text-sm hover:bg-[#484848] active:scale-95 transition-all select-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-400"
      title={`${dateString} (Missed - Click to mark complete)`}
      aria-label={`${dateString} missed`}
    >
      <span>{dayNumber}</span>
    </button>
  );
}
