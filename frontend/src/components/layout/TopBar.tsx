'use client';

import { Bell, Search } from 'lucide-react';

interface TopBarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function TopBar({ title, subtitle, actions }: TopBarProps) {
  return (
    <div className="h-14 border-b border-border flex items-center px-6 gap-4 bg-surface/80 backdrop-blur-sm sticky top-0 z-40">
      <div className="flex-1 min-w-0">
        <h1 className="text-base font-semibold text-text-primary truncate">{title}</h1>
        {subtitle && (
          <p className="text-xs text-text-secondary truncate">{subtitle}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        <button className="w-8 h-8 rounded-md hover:bg-surface-elevated flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors">
          <Bell className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
