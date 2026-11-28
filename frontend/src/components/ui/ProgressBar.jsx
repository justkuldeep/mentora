import React from 'react';
import { cn } from '../../lib/utils';

export function ProgressBar({ value = 0, size = 'md', showLabel = false, className }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const heights = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-3.5',
  };

  return (
    <div className={cn('w-full', className)}>
      {showLabel && (
        <div className="flex justify-between text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
          <span>Progress</span>
          <span className="text-[#110E0E] dark:text-[#F5EFE6] font-semibold">{clamped}%</span>
        </div>
      )}
      <div
        className={cn(
          'w-full bg-[#E5D8C5] dark:bg-[#261F21] rounded-full overflow-hidden',
          heights[size] || heights.md
        )}
      >
        <div
          className="h-full rounded-full progress-fill-animated transition-all duration-700 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
