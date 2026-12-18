import React from 'react';
import { ChevronLeft, ChevronRight, Bell, BellOff, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { addDays } from '../utils/dateUtils';
import {
  sortCheckpoints,
  formatTimeSlot,
  isCheckpointOverdue,
  computeDayCompletion
} from '../utils/checkpointUtils';

export default function TodayCheckpoints({
  selectedDate,
  today,
  startDate,
  checkpoints,
  completedMap,
  currentTimeHHmm,
  onSelectDate,
  onToggleCheckpoint,
  onOpenManager
}) {
  const isFuture = selectedDate > today;
  const isPast = selectedDate < today;
  const isToday = selectedDate === today;
  const isBeforeStart = selectedDate < startDate;

  const activeCheckpoints = sortCheckpoints(
    (checkpoints || []).filter((cp) => cp && cp.active !== false)
  );

  const { completedCount, totalCount } = computeDayCompletion(
    activeCheckpoints,
    completedMap
  );

  const canGoPrev = Boolean(startDate) && selectedDate > startDate;
  const canGoNext = selectedDate < today;

  const headerLabel = isToday
    ? "TODAY'S CHECKPOINTS"
    : isPast
      ? 'PAST CHECKPOINTS'
      : 'CHECKPOINTS';

  return (
    <section
      className="w-full mt-5 border border-neutral-200 rounded-sm bg-white"
      aria-label="Daily Checkpoints"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-neutral-200 bg-neutral-50">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[11px] font-bold tracking-wider uppercase text-black">
            {headerLabel}
          </h2>
          <span className="font-mono text-[11px] font-medium text-neutral-500">
            {selectedDate}
          </span>
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black bg-white border border-neutral-300 hover:border-black rounded-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Back to Today</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 mr-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, -1))}
              disabled={!canGoPrev}
              className={`p-1 rounded-xs border transition-colors ${
                canGoPrev
                  ? 'border-neutral-200 bg-white text-black hover:border-black cursor-pointer'
                  : 'border-neutral-100 bg-neutral-50 text-neutral-300 cursor-not-allowed'
              }`}
              title="Previous day"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDays(selectedDate, 1))}
              disabled={!canGoNext}
              className={`p-1 rounded-xs border transition-colors ${
                canGoNext
                  ? 'border-neutral-200 bg-white text-black hover:border-black cursor-pointer'
                  : 'border-neutral-100 bg-neutral-50 text-neutral-300 cursor-not-allowed'
              }`}
              title="Next day"
              aria-label="Next day"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="font-mono text-xs font-bold text-black px-1.5">
            {completedCount} / {totalCount}
          </span>

          <button
            type="button"
            onClick={onOpenManager}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-black bg-white border border-neutral-300 hover:border-black rounded-xs transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Manage</span>
          </button>
        </div>
      </div>

      {/* Checkpoints List */}
      {activeCheckpoints.length === 0 ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-5 bg-white">
          <p className="text-xs text-neutral-500 font-medium">
            No daily checkpoints yet.
          </p>
          <button
            type="button"
            onClick={onOpenManager}
            className="px-3 py-1.5 bg-black text-white text-[11px] font-bold uppercase tracking-wider rounded-xs hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Add Checkpoints
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {activeCheckpoints.map((cp) => {
            const isCompleted = Boolean(completedMap?.[cp.id]);
            const isLocked = isFuture || isBeforeStart;
            const timeLabel = formatTimeSlot(cp);
            const overdue =
              isToday &&
              isCheckpointOverdue(
                cp,
                selectedDate,
                today,
                currentTimeHHmm,
                isCompleted
              );

            let boxClasses =
              'w-7 h-7 sm:w-8 sm:h-8 rounded-xs shrink-0 flex items-center justify-center transition-all select-none ';
            if (isLocked) {
              boxClasses +=
                'bg-neutral-50 border border-neutral-200 text-neutral-300 cursor-not-allowed';
            } else if (isCompleted) {
              boxClasses +=
                'bg-[#E60000] text-white hover:bg-[#d40000] active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#E60000]';
            } else if (isPast) {
              boxClasses +=
                'bg-[#3A3A3A] text-neutral-300 hover:bg-[#484848] active:scale-95 cursor-pointer focus:outline-none focus:ring-1 focus:ring-neutral-400';
            } else {
              boxClasses +=
                'bg-white border-2 border-black text-black hover:bg-neutral-50 active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-black';
            }

            return (
              <li
                key={cp.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-neutral-50/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => !isLocked && onToggleCheckpoint(cp.id)}
                    className={boxClasses}
                    aria-label={`${cp.title} ${isCompleted ? 'completed' : 'incomplete'}`}
                    aria-pressed={isCompleted}
                  >
                    {isCompleted && (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>

                  <div className="flex flex-col min-w-0">
                    <span
                      className={`text-sm font-medium truncate ${
                        isCompleted
                          ? 'line-through text-neutral-400'
                          : 'text-black'
                      }`}
                    >
                      {cp.title}
                    </span>
                    {timeLabel && (
                      <span className="font-mono text-[11px] text-neutral-500">
                        {timeLabel}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {overdue && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-xs bg-[#3A3A3A] text-white">
                      OVERDUE
                    </span>
                  )}

                  <span
                    className={cp.notify ? 'text-black' : 'text-neutral-300'}
                    title={
                      cp.notify
                        ? 'Notifications enabled for this checkpoint'
                        : 'Notifications off'
                    }
                    aria-label={cp.notify ? 'Alerts on' : 'Alerts off'}
                  >
                    {cp.notify ? (
                      <Bell className="w-3.5 h-3.5" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
