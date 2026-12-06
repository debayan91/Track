import React from 'react';

export default function StatsPanel({ stats }) {
  const { total = 0, last7 = 0, last30 = 0, streak = 0 } = stats || {};

  const statItems = [
    {
      label: 'TOTAL DAYS',
      value: total,
      unit: 'days',
      highlight: false
    },
    {
      label: 'LAST 7 DAYS',
      value: `${last7} / 7`,
      unit: `${Math.round((last7 / 7) * 100)}%`,
      highlight: false
    },
    {
      label: 'LAST 30 DAYS',
      value: `${last30} / 30`,
      unit: `${Math.round((last30 / 30) * 100)}%`,
      highlight: false
    },
    {
      label: 'CURRENT STREAK',
      value: streak,
      unit: streak === 1 ? 'day' : 'days',
      highlight: streak > 0
    }
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 w-full mt-6">
      {statItems.map((item, idx) => (
        <div 
          key={idx}
          className={`flex flex-col justify-between p-3 sm:p-4 rounded-sm border transition-all ${
            item.highlight 
              ? 'border-neutral-900 bg-neutral-900 text-white shadow-xs' 
              : 'border-neutral-200 bg-white text-neutral-900'
          }`}
        >
          <span className={`text-[10px] sm:text-[11px] font-bold tracking-wider ${
            item.highlight ? 'text-neutral-400' : 'text-neutral-500'
          }`}>
            {item.label}
          </span>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black tracking-tight leading-none">
              {item.value}
            </span>
            <span className={`text-[11px] font-medium ${
              item.highlight ? 'text-neutral-300' : 'text-neutral-400'
            }`}>
              {item.unit}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
