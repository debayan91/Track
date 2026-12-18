import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Calendar as CalendarIcon,
  ListChecks,
  Bell
} from 'lucide-react';
import { parseLocalDate } from '../utils/dateUtils';

export default function Header({
  viewYear,
  viewMonth,
  startDate,
  today,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
  onUpdateStartDate,
  onOpenCheckpoints,
  onOpenSettings,
  notificationsEnabled,
  checkpointsCount,
  user,
  onSignOut,
  syncStatus
}) {
  const [isEditingStart, setIsEditingStart] = useState(false);
  const [tempStart, setTempStart] = useState(startDate);

  // Month title: e.g. "OCTOBER 2026"
  const monthDate = new Date(viewYear, viewMonth, 1);
  const monthName = monthDate.toLocaleString('default', { month: 'long' }).toUpperCase();

  // Check if viewing current month
  const todayDate = parseLocalDate(today);
  const isCurrentMonthView = todayDate.getFullYear() === viewYear && todayDate.getMonth() === viewMonth;

  // Can we navigate backward? Can't go strictly before startDate's month
  const startD = parseLocalDate(startDate);
  const canGoPrev = (viewYear > startD.getFullYear()) || 
                    (viewYear === startD.getFullYear() && viewMonth > startD.getMonth());

  const handleSaveStart = (e) => {
    e.preventDefault();
    if (tempStart) {
      onUpdateStartDate(tempStart);
    }
    setIsEditingStart(false);
  };

  return (
    <header className="w-full flex flex-col gap-4 border-b border-neutral-200 pb-5">
      {/* Top row: Brand Logo + Name + Sync / User Info */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* Brand Logo: Solid plain bright red square */}
          <div 
            className="w-7 h-7 sm:w-8 sm:h-8 bg-[#E60000] rounded-xs shadow-xs" 
            aria-label="Track Logo"
          />
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-black uppercase">
            Track
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs">
          {syncStatus && (
            <span 
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium tracking-wide uppercase ${
                syncStatus === 'synced' 
                  ? 'bg-neutral-100 text-neutral-600' 
                  : syncStatus === 'syncing' 
                  ? 'bg-red-50 text-red-600 animate-pulse' 
                  : 'bg-neutral-100 text-neutral-500'
              }`}
              title="Cloud sync state"
            >
              {syncStatus}
            </span>
          )}

          {onOpenCheckpoints && (
            <button
              type="button"
              onClick={onOpenCheckpoints}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xs border border-neutral-200 bg-white text-black hover:border-black transition-colors cursor-pointer text-[11px] font-bold uppercase tracking-wider"
              title="Manage daily checkpoints"
              aria-label="Manage daily checkpoints"
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Checkpoints</span>
              {typeof checkpointsCount === 'number' && checkpointsCount > 0 && (
                <span className="font-mono text-[10px] text-neutral-500">
                  {checkpointsCount}
                </span>
              )}
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="relative p-1.5 rounded-xs border border-neutral-200 bg-white text-black hover:border-black transition-colors cursor-pointer"
              title="Notification & timezone settings"
              aria-label="Settings"
            >
              <Bell className="w-3.5 h-3.5" />
              {notificationsEnabled && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#E60000]"
                  aria-hidden="true"
                />
              )}
            </button>
          )}

          {user && (
            <div className="flex items-center gap-2 border-l border-neutral-200 pl-2">
              <span 
                className="hidden sm:inline-block max-w-[100px] truncate text-neutral-500 font-medium" 
                title={user.email || user.displayName}
              >
                {user.displayName || user.email?.split('@')[0]}
              </span>
              <button
                onClick={onSignOut}
                className="text-neutral-500 hover:text-black transition-colors font-medium px-1.5 py-0.5 hover:bg-neutral-100 rounded text-[11px] cursor-pointer"
                title="Sign out of your account"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Start Date Setting row */}
      <div className="flex items-center justify-between text-xs text-neutral-600 bg-neutral-50 px-3 py-2 rounded-sm border border-neutral-200">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-3.5 h-3.5 text-neutral-500" />
          <span className="font-semibold text-neutral-700 uppercase tracking-wide text-[10px] sm:text-[11px]">
            Start Date:
          </span>
          {!isEditingStart ? (
            <span className="font-mono font-medium text-black text-[11px] sm:text-xs">
              {startDate}
            </span>
          ) : (
            <form onSubmit={handleSaveStart} className="flex items-center gap-1.5">
              <input 
                type="date"
                value={tempStart}
                onChange={(e) => setTempStart(e.target.value)}
                className="border border-neutral-300 rounded px-1.5 py-0.5 text-xs font-mono bg-white text-black focus:outline-none focus:ring-1 focus:ring-black"
                max={today}
              />
              <button 
                type="submit"
                className="bg-black text-white px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Save
              </button>
              <button 
                type="button"
                onClick={() => { setTempStart(startDate); setIsEditingStart(false); }}
                className="text-neutral-500 hover:text-black px-1.5 py-0.5 text-[10px] cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}
        </div>

        {!isEditingStart && (
          <button
            onClick={() => { setTempStart(startDate); setIsEditingStart(true); }}
            className="text-[11px] font-medium text-neutral-600 hover:text-black underline underline-offset-2 hover:no-underline cursor-pointer"
          >
            Change
          </button>
        )}
      </div>

      {/* Navigation Row: Month & Year + Backward/Forward + Today jump */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-baseline gap-2">
          <span className="text-xl sm:text-2xl font-black tracking-tight text-black">
            {monthName}
          </span>
          <span className="text-base sm:text-lg font-bold text-neutral-400">
            {viewYear}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!isCurrentMonthView && (
            <button
              onClick={onJumpToday}
              className="flex items-center gap-1 text-xs font-bold text-black border border-neutral-300 hover:border-black bg-white hover:bg-neutral-50 px-2.5 py-1 rounded-sm transition-all cursor-pointer mr-1"
              title="Jump to today's month"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Today</span>
            </button>
          )}

          <button
            onClick={onPrevMonth}
            disabled={!canGoPrev}
            className={`p-1.5 rounded-sm border transition-colors cursor-pointer ${
              canGoPrev 
                ? 'border-neutral-200 text-black hover:border-black hover:bg-neutral-50' 
                : 'border-neutral-100 text-neutral-300 cursor-not-allowed bg-neutral-50'
            }`}
            title="Previous month"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={onNextMonth}
            className="p-1.5 rounded-sm border border-neutral-200 text-black hover:border-black hover:bg-neutral-50 transition-colors cursor-pointer"
            title="Next month"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
