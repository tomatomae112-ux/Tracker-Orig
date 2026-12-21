import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, Edit3, X } from 'lucide-react';
import { PendingDateChangeChoice } from '../types';
import { calculateDaysDelayed, formatDueYmd, useEscapeKey } from '../utils/time';

interface DateChangeReasonModalProps {
  pending: PendingDateChangeChoice | null;
  onChooseWrongDate: () => void;
  onChooseEarlier: (note: string) => void;
  onChooseProcrastinated: (clickedAtIso: string) => void;
  onCancel: () => void;
}

export const DateChangeReasonModal: React.FC<DateChangeReasonModalProps> = ({
  pending,
  onChooseWrongDate,
  onChooseEarlier,
  onChooseProcrastinated,
  onCancel,
}) => {
  const [earlyNote, setEarlyNote] = useState('');

  useEscapeKey(Boolean(pending), onCancel);

  useEffect(() => {
    if (!pending) return;
    setEarlyNote(`Planned earlier (${pending.oldPlannedDate} → ${pending.newPlannedDate})`);
  }, [pending]);

  if (!pending) return null;

  const daysDiff = calculateDaysDelayed(pending.oldPlannedDate, pending.newPlannedDate);
  const isEarlier = daysDiff < 0;
  const diffLabel =
    daysDiff > 0
      ? `+${daysDiff} day${daysDiff === 1 ? '' : 's'} later`
      : daysDiff < 0
        ? `${Math.abs(daysDiff)} day${Math.abs(daysDiff) === 1 ? '' : 's'} earlier`
        : 'Same day';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="date-change-reason-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#171A21]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isEarlier
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-amber-500/15 text-amber-500'
              }`}
            >
              {isEarlier ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h3
                id="date-change-reason-title"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {isEarlier ? 'Moving task earlier' : 'Planned date changed'}
              </h3>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {pending.task.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel date change"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs dark:border-white/[0.07] dark:bg-[#111318]">
            <div className="font-mono text-slate-600 dark:text-slate-300">
              <span className="text-slate-400 dark:text-slate-500">From: </span>
              {formatDueYmd(pending.oldPlannedDate)}
              <span className="mx-2 text-slate-400">→</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatDueYmd(pending.newPlannedDate)}
              </span>
            </div>
            <span
              className={`shrink-0 font-mono text-[11px] font-semibold ${
                daysDiff > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {diffLabel}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {isEarlier
              ? 'Are you planning to do this ahead of schedule, or just fixing a wrong date?'
              : 'Was this just fixing a wrong date, or are you moving your planned schedule because you put it off / changed your mind?'}
          </p>

          {isEarlier && (
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Early schedule note (saved to the task)
              </label>
              <input
                type="text"
                value={earlyNote}
                onChange={(e) => setEarlyNote(e.target.value)}
                placeholder="e.g. Doing this early to get ahead"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>
          )}

          <div className="space-y-2.5">
            {isEarlier ? (
              <button
                type="button"
                onClick={() =>
                  onChooseEarlier(
                    earlyNote.trim() ||
                      `Planned earlier (${pending.oldPlannedDate} → ${pending.newPlannedDate})`,
                  )
                }
                className="flex w-full items-start gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] px-4 py-3 text-left transition-colors hover:border-emerald-500/60 hover:bg-emerald-500/[0.12] dark:border-emerald-500/30 dark:bg-emerald-500/[0.08] dark:hover:bg-emerald-500/[0.16]"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Yes, planning to do it earlier
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Update the planned date and add the early-date note directly to this task.
                  </p>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onChooseProcrastinated(new Date().toISOString())}
                className="flex w-full items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] px-4 py-3 text-left transition-colors hover:border-amber-500/60 hover:bg-amber-500/[0.12] dark:border-amber-500/30 dark:bg-amber-500/[0.08] dark:hover:bg-amber-500/[0.16]"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Yes, I procrastinated / changed my mind
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Starts the log timer right now, marks Rescheduled, and opens the Procrastination Log.
                  </p>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={onChooseWrongDate}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-blue-500/50 hover:bg-blue-50/50 dark:border-white/[0.08] dark:bg-[#1D212B] dark:hover:border-blue-500/40 dark:hover:bg-blue-500/10"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/12 text-blue-500">
                <Edit3 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Just a wrong date / typo
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Update the planned date silently without logging a note or delay.
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
