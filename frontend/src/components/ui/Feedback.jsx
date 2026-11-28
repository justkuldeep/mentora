import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export function LoadingScreen({ label = 'Loading your workspace...', className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-20 gap-3 text-center animate-fade-in',
        className
      )}
    >
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7A1C2E]/15 to-[#110E0E]/10 dark:from-[#94253B]/25 dark:to-[#F5EFE6]/10 border border-[#7A1C2E]/35 flex items-center justify-center animate-pulse-wine">
        <Loader2 className="w-5 h-5 text-[#7A1C2E] dark:text-[#E59AA9] animate-spin" />
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="glass-card p-10 text-center flex flex-col items-center justify-center max-w-lg mx-auto animate-scale-in">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7A1C2E]/15 to-[#110E0E]/10 border border-[#7A1C2E]/30 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6 text-[#7A1C2E] dark:text-[#E59AA9]" />
        </div>
      )}
      <h3 className="text-lg font-semibold text-[#110E0E] dark:text-[#F5EFE6] mb-1.5">{title}</h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}
