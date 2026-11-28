import React from 'react';
import { cn } from '../../lib/utils';

export function Card({ children, className, hover = false, ...props }) {
  return (
    <div
      className={cn(
        'glass-card p-5',
        hover && 'interactive-card',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
