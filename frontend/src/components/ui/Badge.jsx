import React from 'react';
import { cn } from '../../lib/utils';

export function Badge({ children, className, variant = 'default' }) {
  const styles = {
    default:
      'bg-[#EFE6D7] dark:bg-[#211B1C] text-[#2A2422] dark:text-[#E5D9C7] border border-[#DDD0BC] dark:border-[#342B2D]',
    primary:
      'bg-[#7A1C2E]/12 text-[#7A1C2E] dark:bg-[#94253B]/20 dark:text-[#EE9EB0] border border-[#7A1C2E]/30',
    purple:
      'bg-[#5E1423]/14 text-[#5E1423] dark:bg-[#7A1C2E]/25 dark:text-[#F2B5C2] border border-[#5E1423]/30',
    success:
      'bg-[#110E0E] text-[#F5EFE6] dark:bg-[#F5EFE6] dark:text-[#110E0E] border border-[#110E0E] dark:border-[#F5EFE6]',
    warning:
      'bg-[#E8DBC8] dark:bg-[#2B2224] text-[#7A1C2E] dark:text-[#F0C8B8] border border-[#7A1C2E]/30',
    danger:
      'bg-[#7A1C2E] text-[#FBF8F3] border border-[#5E1423]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors duration-200',
        styles[variant] || styles.default,
        className
      )}
    >
      {children}
    </span>
  );
}
