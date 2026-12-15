import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  variant?: 'badge' | 'floating';
  offsetBottom?: boolean;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  variant = 'floating',
  offsetBottom = false,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  if (variant === 'badge') {
    return (
      <span
        role="status"
        title="Offline Mode — Local & cached workspace data active"
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[11px] font-medium whitespace-nowrap shrink-0"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Offline</span>
      </span>
    );
  }

  return (
    <div
      role="status"
      className={`fixed left-4 z-30 flex items-center gap-2 rounded-lg bg-amber-600 dark:bg-amber-500 px-3 py-1.5 text-xs font-medium text-white shadow-lg transition-all ${
        offsetBottom ? 'bottom-24 sm:bottom-20' : 'bottom-4'
      }`}
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse shrink-0" aria-hidden="true" />
      <span>Offline Mode — Local &amp; cached data active</span>
    </div>
  );
};
