import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ReactNode } from 'react';

function cn(...inputs: Parameters<typeof clsx>) {
  return twMerge(clsx(...inputs));
}

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'indigo' | 'green' | 'yellow' | 'red' | 'blue' | 'orange';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  const variants = {
    default: 'bg-surface-elevated text-text-secondary border border-border',
    indigo: 'bg-accent/10 text-accent border border-accent/20',
    green: 'bg-success/10 text-success border border-success/20',
    yellow: 'bg-warning/10 text-warning border border-warning/20',
    red: 'bg-error/10 text-error border border-error/20',
    blue: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
    orange: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
