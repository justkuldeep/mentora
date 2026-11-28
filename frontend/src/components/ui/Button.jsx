import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

const VARIANTS = {
  primary: 'gradient-btn border border-transparent',
  secondary:
    'bg-[#110E0E] text-[#F5EFE6] hover:bg-[#231D1E] dark:bg-[#F5EFE6] dark:text-[#110E0E] dark:hover:bg-[#EAE0D0] border border-transparent shadow-sm hover:-translate-y-[1px]',
  outline:
    'bg-[#FBF8F3]/80 dark:bg-[#171213]/80 border border-[#D8C9B2] dark:border-[#32292B] text-[#110E0E] dark:text-[#F5EFE6] hover:bg-[#EFE6D7] dark:hover:bg-[#231B1D] hover:border-[#7A1C2E]/45',
  ghost:
    'bg-transparent text-[#3A322D] dark:text-[#D8CBB8] hover:bg-[#EBE0D0]/80 dark:hover:bg-[#211A1C] hover:text-[#110E0E] dark:hover:text-[#FBF8F3] border border-transparent',
  danger:
    'bg-[#7A1C2E]/15 text-[#7A1C2E] dark:text-[#F09EB0] border border-[#7A1C2E]/35 hover:bg-[#7A1C2E] hover:text-[#FBF8F3]',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-base rounded-xl gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-[#7A1C2E]/50 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
