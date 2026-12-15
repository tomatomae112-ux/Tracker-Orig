import React from 'react';
import { Calendar, Clock, X } from 'lucide-react';
import {
  formatClockTime12h,
  formatDayHeadingFromYmd,
  formatTimeShort,
  useEscapeKey,
} from '../utils/time';

export type PendingHabitSyncPrompt =
  | {
      kind: 'single';
      habitId: string;
      habitTitle: string;
      slotId?: string;
      slotLabel?: string;
      ymd: string;
      scheduledTime: string;
      completedAt: string;
    }
  | {
      kind: 'batch';
      timedCount: number;
      untimedCount: number;
    };

interface HabitSyncTimeModalProps {
  prompt: PendingHabitSyncPrompt | null;
  calendarLabel: string;
  isBusy?: boolean;
  onChooseTimeMode: (mode: 'scheduled' | 'actual') => void;
  onSkip: () => void;
}

export const HabitSyncTimeModal: React.FC<HabitSyncTimeModalProps> = ({
  prompt,
  calendarLabel,
  isBusy = false,
  onChooseTimeMode,
  onSkip,
}) => {
  useEscapeKey(Boolean(prompt) && !isBusy, onSkip);

  if (!prompt) return null;

  return (
    <div
      onClick={() => !isBusy && onSkip()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-sync-time-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-md w-full overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="habit-sync-time-title"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Choose Google Calendar Time
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {prompt.kind === 'single'
                ? `${prompt.habitTitle}${prompt.slotLabel ? ` — ${prompt.slotLabel}` : ''} · ${formatDayHeadingFromYmd(prompt.ymd)}`
                : `${prompt.timedCount} scheduled habit${prompt.timedCount === 1 ? '' : 's'} ready to sync to ${calendarLabel}`}
            </p>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            aria-label="Close calendar time choice"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {prompt.kind === 'single'
              ? `Your exact completion time (${formatTimeShort(prompt.completedAt)}) is always saved in Cadence. Where should the event be placed on ${calendarLabel}?`
              : `Exact completion times stay saved in Cadence. Choose how timed habits should be placed on ${calendarLabel}:`}
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onChooseTimeMode('scheduled')}
              className="w-full px-4 py-3 rounded-lg border border-blue-200 dark:border-blue-500/35 bg-blue-50/70 dark:bg-blue-500/10 hover:bg-blue-100/80 dark:hover:bg-blue-500/20 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {prompt.kind === 'single'
                      ? `Scheduled Time (${formatClockTime12h(prompt.scheduledTime)})`
                      : 'Use Habit Scheduled Times'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Place Google Calendar event at the planned routine slot
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                {prompt.kind === 'single' ? formatClockTime12h(prompt.scheduledTime) : 'Planned'}
              </span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => onChooseTimeMode('actual')}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#13161D] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {prompt.kind === 'single'
                      ? `Actual Completion Time (${formatTimeShort(prompt.completedAt)})`
                      : 'Use Actual Completion Times'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Place Google Calendar event when it was actually finished
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                {prompt.kind === 'single' ? formatTimeShort(prompt.completedAt) : 'Actual'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={onSkip}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] whitespace-nowrap transition-colors"
            >
              {prompt.kind === 'single' ? 'Keep Local Only' : 'Cancel'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
