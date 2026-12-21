import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Play, Trash2, X } from 'lucide-react';
import { Habit } from '../types';
import {
  addDaysToYmd,
  calculateDateTimeDurationMin,
  formatDayHeadingFromYmd,
  getHabitDayStatus,
  getHabitDurationUnit,
  getLocalTodayYmd,
  getNowHHMM,
  useEscapeKey,
} from '../utils/time';

export interface HabitLogSavePayload {
  value?: number;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  durationMin?: number;
  status?: 'Done' | 'In Progress';
  notes?: string;
}

interface HabitLogModalProps {
  habit: Habit | null;
  ymd: string;
  onSave: (habitId: string, ymd: string, payload: HabitLogSavePayload) => void;
  onClear?: (habitId: string, ymd: string) => void;
  onStartTimer?: (habit: Habit) => void;
  onClose: () => void;
}

export const HabitLogModal: React.FC<HabitLogModalProps> = ({
  habit,
  ymd,
  onSave,
  onClear,
  onStartTimer,
  onClose,
}) => {
  const [valueInput, setValueInput] = useState('');
  const [startDate, setStartDate] = useState(ymd);
  const [endDate, setEndDate] = useState(ymd);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');

  useEscapeKey(Boolean(habit), onClose);

  useEffect(() => {
    if (!habit) return;
    const dayStatus = getHabitDayStatus(habit, ymd);
    const entry = dayStatus.entry;
    setValueInput(dayStatus.value > 0 ? String(dayStatus.value) : '');
    setStartDate(entry?.startDate || ymd);
    setEndDate(entry?.endDate || ymd);
    setStartTime(entry?.startTime || '');
    setEndTime(entry?.endTime || '');
    setNotes(entry?.notes || '');
  }, [habit, ymd]);

  if (!habit) return null;

  const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
  const target = isMeasurable ? (habit.targetValue as number) : 1;
  const durationUnit = isMeasurable ? getHabitDurationUnit(habit.unit) : null;

  const prevDayYmd = addDaysToYmd(ymd, -1);
  const isTodayLog = ymd === getLocalTodayYmd();
  const isOvernightSpan = startDate < endDate;
  const looksOvernightSameDay =
    Boolean(startTime && endTime) && startDate === endDate && endTime < startTime;
  const isReversedDates = Boolean(startDate && endDate && endDate < startDate);

  const computedClockMin = calculateDateTimeDurationMin(
    startDate,
    startTime,
    endDate,
    endTime,
  );
  const parsedValue = isMeasurable
    ? Math.max(0, Number(valueInput) || 0)
    : startTime || endTime || notes.trim()
      ? 1
      : 1;

  const effectiveDurationMin: number | undefined =
    typeof computedClockMin === 'number' && computedClockMin > 0
      ? computedClockMin
      : habit.completions[ymd]?.durationMin;

  const previewStatus: 'Not Started' | 'In Progress' | 'Done' = isMeasurable
    ? parsedValue >= target
      ? 'Done'
      : parsedValue > 0
        ? 'In Progress'
        : 'Not Started'
    : 'Done';

  const progressPct = isMeasurable ? Math.min(100, Math.round((parsedValue / target) * 100)) : 100;

  const syncDurationToValue = (
    nextStartDate: string,
    nextStartTime: string,
    nextEndDate: string,
    nextEndTime: string,
  ) => {
    if (!durationUnit) return;
    const mins = calculateDateTimeDurationMin(
      nextStartDate,
      nextStartTime,
      nextEndDate,
      nextEndTime,
    );
    if (typeof mins === 'number' && mins >= 0) {
      if (durationUnit === 'minutes') {
        setValueInput(String(Math.round(mins * 10) / 10));
      } else {
        setValueInput(String(Math.round((mins / 60) * 100) / 100));
      }
    }
  };

  const handleStartDateChange = (nextStartDate: string) => {
    setStartDate(nextStartDate);
    syncDurationToValue(nextStartDate, startTime, endDate, endTime);
  };

  const handleEndDateChange = (nextEndDate: string) => {
    setEndDate(nextEndDate);
    syncDurationToValue(startDate, startTime, nextEndDate, endTime);
  };

  const handleStartChange = (nextStart: string) => {
    setStartTime(nextStart);
    syncDurationToValue(startDate, nextStart, endDate, endTime);
  };

  const handleEndChange = (nextEnd: string) => {
    setEndTime(nextEnd);
    syncDurationToValue(startDate, startTime, endDate, nextEnd);
  };

  const handleSetYesterdayToToday = () => {
    setStartDate(prevDayYmd);
    setEndDate(ymd);
    syncDurationToValue(prevDayYmd, startTime, ymd, endTime);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReversedDates) return;
    const nowClock = getNowHHMM();
    const finalStart = startTime.trim() || undefined;
    const finalEnd = endTime.trim() || (previewStatus === 'Done' ? nowClock : undefined);
    const effectiveStartDate =
      startDate === endDate && finalStart && finalEnd && finalEnd < finalStart
        ? prevDayYmd
        : startDate;
    const finalClockMin = calculateDateTimeDurationMin(
      effectiveStartDate,
      finalStart,
      endDate,
      finalEnd,
    );
    const durationMinToSave =
      typeof finalClockMin === 'number' && finalClockMin > 0
        ? finalClockMin
        : habit.completions[ymd]?.durationMin;

    const startDateToSave = effectiveStartDate !== ymd ? effectiveStartDate : undefined;
    const endDateToSave = endDate !== ymd ? endDate : undefined;

    if (isMeasurable) {
      const val = Math.max(0, Number(valueInput) || 0);
      if (val <= 0 && !finalStart && !finalEnd) {
        onClear?.(habit.id, ymd);
        onClose();
        return;
      }
      onSave(habit.id, ymd, {
        value: val,
        startDate: startDateToSave,
        endDate: endDateToSave,
        startTime: finalStart,
        endTime: finalEnd,
        durationMin: durationMinToSave,
        status: val >= target ? 'Done' : 'In Progress',
        notes: notes.trim() || undefined,
      });
    } else {
      onSave(habit.id, ymd, {
        startDate: startDateToSave,
        endDate: endDateToSave,
        startTime: finalStart || finalEnd,
        endTime: finalEnd,
        durationMin: durationMinToSave,
        status: 'Done',
        notes: notes.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-log-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#171A21]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
          <div className="min-w-0">
            <h3
              id="habit-log-modal-title"
              className="truncate text-sm font-semibold text-slate-900 dark:text-white"
            >
              Log {habit.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDayHeadingFromYmd(ymd)}
              {isMeasurable ? ` · Target: ${target} ${habit.unit || 'units'}` : ' · Daily Habit'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close habit log popup"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {isMeasurable && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 space-y-2 dark:border-white/[0.07] dark:bg-[#111318]">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Target vs. Actual
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    previewStatus === 'Done'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : previewStatus === 'In Progress'
                        ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                        : 'bg-slate-200/70 text-slate-500 dark:bg-white/[0.06] dark:text-slate-400'
                  }`}
                >
                  {previewStatus === 'Done' && <CheckCircle2 className="h-3 w-3" />}
                  {previewStatus}
                </span>
              </div>
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-lg font-bold text-slate-900 dark:text-white">
                  {parsedValue}{' '}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    / {target} {habit.unit || ''}
                  </span>
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{progressPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                <div
                  className={`h-full rounded-full transition-all ${
                    previewStatus === 'Done' ? 'bg-emerald-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {isMeasurable && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Actual Progress ({habit.unit || 'units'})
              </label>
              <input
                type="number"
                min={0}
                step="any"
                autoFocus
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder={`0 – ${target}`}
                className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[0.5, 1, 5].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => {
                      const next = Math.round(((Number(valueInput) || 0) + step) * 100) / 100;
                      setValueInput(String(next));
                    }}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/[0.09] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    +{step}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setValueInput(String(Math.round((target / 2) * 100) / 100))}
                  className="rounded-md border border-blue-500/35 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => setValueInput(String(target))}
                  className="rounded-md border border-emerald-500/40 px-2.5 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                >
                  100% ({target})
                </button>
              </div>
            </div>
          )}

          {/* Per-day / Overnight Start & End Date + Time */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-blue-500" />
                Start &amp; End Date / Time
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSetYesterdayToToday}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    startDate === prevDayYmd && endDate === ymd
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/[0.09] dark:text-slate-300 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {isTodayLog ? 'Yesterday → Today' : 'Prev Day → Log Day'}
                </button>
                {typeof effectiveDurationMin === 'number' && effectiveDurationMin > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    {effectiveDurationMin >= 60
                      ? `${Math.round((effectiveDurationMin / 60) * 100) / 100}h (${effectiveDurationMin}m)`
                      : `${effectiveDurationMin} min`}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartChange(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => handleEndChange(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
                />
              </div>
            </div>

            {isReversedDates && (
              <p className="text-[11px] font-medium text-rose-500">
                End date cannot be earlier than start date.
              </p>
            )}
            {looksOvernightSameDay && !isReversedDates && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-[11px] text-indigo-700 dark:text-indigo-300">
                <span>Overnight detected — Start Date will auto-save as {prevDayYmd}.</span>
                <button
                  type="button"
                  onClick={handleSetYesterdayToToday}
                  className="font-semibold underline"
                >
                  Apply now
                </button>
              </div>
            )}
            {isOvernightSpan && !isReversedDates && (
              <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                Spans {startDate} → {endDate} (great for Sleep and overnight habits).
              </p>
            )}
            {durationUnit && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Entering Start &amp; End automatically calculates your {durationUnit} progress and
                marks it <span className="font-medium text-emerald-500">Done</span> once it reaches{' '}
                {target} {habit.unit} (otherwise <span className="font-medium text-blue-500">In Progress</span>).
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for this day..."
              className="w-full min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.09] dark:bg-[#111318] dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {onStartTimer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartTimer(habit);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/12 px-3 py-2 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-500/20 dark:text-blue-400"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Timer
                </button>
              )}
              {onClear && habit.completions[ymd] && (
                <button
                  type="button"
                  onClick={() => {
                    onClear(habit.id, ymd);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-rose-500 hover:bg-rose-500/10 dark:border-white/[0.09]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/[0.09] dark:text-slate-200 dark:hover:bg-white/[0.05]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isReversedDates}
                className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                  previewStatus === 'Done'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {previewStatus === 'Done' ? 'Save & Mark Done' : 'Save Partial'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
