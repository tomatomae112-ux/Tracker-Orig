import React from 'react';
import { Flag } from 'lucide-react';
import { FocusItemSource, PriorityLevel } from '../types';

export const PriorityBadge: React.FC<{
  priority: PriorityLevel;
  compact?: boolean;
  showNone?: boolean;
}> = ({ priority, compact = false, showNone = false }) => {
  if (priority === 'none' && !showNone) {
    return null;
  }

  const styles: Record<PriorityLevel, string> = {
    high: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    medium:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    low: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
    none: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#1D212B] dark:text-slate-400 dark:border-white/[0.08]',
  };

  const flagColors: Record<PriorityLevel, string> = {
    high: 'text-rose-500 dark:text-rose-400',
    medium: 'text-amber-500 dark:text-amber-400',
    low: 'text-blue-500 dark:text-blue-400',
    none: 'text-slate-400 dark:text-slate-500',
  };

  const labels: Record<PriorityLevel, string> = {
    high: 'High',
    medium: compact ? 'Med' : 'Medium',
    low: 'Low',
    none: 'None',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium border leading-none whitespace-nowrap shrink-0 ${styles[priority]}`}
    >
      <Flag className={`w-2.5 h-2.5 fill-current ${flagColors[priority]}`} aria-hidden="true" />
      <span>{labels[priority]}</span>
    </span>
  );
};

export const SourceBadge: React.FC<{ source: FocusItemSource }> = ({ source }) => {
  const config: Record<FocusItemSource, { label: string; className: string }> = {
    'local-task': {
      label: 'Task',
      className:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
    },
    'google-task': {
      label: 'Task',
      className:
        'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
    },
    'google-subtask': {
      label: 'Subtask',
      className:
        'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
    },
    'calendar-event': {
      label: 'Calendar Event',
      className:
        'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    },
    'custom-task': {
      label: 'Local Task',
      className:
        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#1D212B] dark:text-slate-300 dark:border-white/[0.08]',
    },
    countdown: {
      label: 'Milestone',
      className:
        'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    },
    habit: {
      label: 'Habit',
      className:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    },
  };

  const { label, className } = config[source];
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium border leading-none whitespace-nowrap shrink-0 ${className}`}
    >
      {label}
    </span>
  );
};
