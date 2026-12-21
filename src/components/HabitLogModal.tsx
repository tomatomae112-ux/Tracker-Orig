import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Play, Plus, Trash2, X } from 'lucide-react';
import { Habit } from '../types';
import {
  addDaysToYmd,
  calculateDateTimeDurationMin,
  computeHabitLogValue,
  formatDayHeadingFromYmd,
  getExistingHabitLogs,
  getHabitDayStatus,
  getHabitDurationUnit,
  getLocalTodayYmd,
  getNowHHMM,
  roundHabitNumber,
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
  onDeleteLog?: (habitId: string, ymd: string, logId: string) => void;
  onClear?: (habitId: string, ymd: string) => void;
  onStartTimer?: (habit: Habit) => void;
  onClose: () => void;
}

export const HabitLogModal: React.FC<HabitLogModalProps> = ({
  habit,
  ymd,
  onSave,
  onDeleteLog,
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

  // Reset form for a fresh log entry whenever opening a different habit/date
  useEffect(() => {
    if (!habit) return;
    setValueInput('');
    setStartDate(ymd);
    setEndDate(ymd);
    setStartTime('');
    setEndTime('');
    setNotes('');
  }, [habit?.id, ymd]);

  if (!habit) return null;

  const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
  const target = isMeasurable ? (habit.targetValue as number) : 1;
  const durationUnit = isMeasurable ? getHabitDurationUnit(habit.unit) : null;

  const dayStatus = getHabitDayStatus(habit, ymd);
  const existingEntry = dayStatus.entry;
  const existingLogs = getExistingHabitLogs(habit, ymd, existingEntry);
  const existingTotal = isMeasurable
    ? roundHabitNumber(
        existingLogs.reduce((sum, l) => sum + computeHabitLogValue(habit, l), 0),
        2,
      )
    : existingLogs.length;
  const existingTotalDuration = roundHabitNumber(
    existingLogs.reduce((sum, l) => sum + (l.durationMin || 0), 0),
    1,
  );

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

  const parsedAddValue = isMeasurable ? Math.max(0, Number(valueInput) || 0) : 1;
  const projectedTotal = isMeasurable
    ? roundHabitNumber(existingTotal + parsedAddValue, 2)
    : existingTotal + 1;

  const effectiveDurationMin: number | undefined =
    typeof computedClockMin === 'number' && computedClockMin > 0
      ? computedClockMin
      : undefined;

  const previewStatus: 'Not Started' | 'In Progress' | 'Done' = isMeasurable
    ? projectedTotal >= target
      ? 'Done'
      : projectedTotal > 0
        ? 'In Progress'
        : 'Not Started'
    : 'Done';

  const progressPct = isMeasurable
    ? Math.min(100, Math.round((projectedTotal / target) * 100))
    : 100;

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
    const finalEnd = endTime.trim() || nowClock;
    const finalStart = startTime.trim() || finalEnd;
    const effectiveStartDate =
      startDate === endDate && finalStart && finalEnd && finalEnd < finalStart
        ? prevDayYmd
        : startDate || ymd;
    const effectiveEndDate = endDate || ymd;
    const finalClockMin = calculateDateTimeDurationMin(
      effectiveStartDate,
      finalStart,
      effectiveEndDate,
      finalEnd,
    );
    const durationMinToSave =
      typeof finalClockMin === 'number' && finalClockMin > 0
        ? finalClockMin
        : undefined;

    if (isMeasurable) {
      const val = Math.max(0, Number(valueInput) || 0);
      if (val <= 0 && !startTime.trim() && !endTime.trim() && !notes.trim()) {
        return;
      }
      onSave(habit.id, ymd, {
        value: val > 0 ? val : undefined,
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
        startTime: finalStart,
        endTime: finalEnd,
        durationMin: durationMinToSave,
        notes: notes.trim() || undefined,
      });
    } else {
      onSave(habit.id, ymd, {
        value: 1,
        startDate: effectiveStartDate,
        endDate: effectiveEndDate,
        startTime: finalStart,
        endTime: finalEnd,
        durationMin: durationMinToSave,
        status: 'Done',
        notes: notes.trim() || undefined,
      });
    }

    // Clear fields cleanly so another session can be added right away, or close modal
    onClose();
  };

  const remainingToTarget = isMeasurable ? Math.max(0, roundHabitNumber(target - existingTotal, 2)) : 0;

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
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#171A21]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-4 dark:border-white/[0.07] dark:bg-[#171A21]">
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
          {/* Running Day Total vs Target */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 space-y-2 dark:border-white/[0.07] dark:bg-[#111318]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {isMeasurable ? 'Day Total (with this log)' : 'Logged Count Today'}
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
                {isMeasurable ? projectedTotal : existingLogs.length}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {isMeasurable
                    ? `/ ${target} ${habit.unit || ''}`
                    : `${existingLogs.length === 1 ? 'log' : 'logs'} saved`}
                </span>
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isMeasurable
                  ? `${progressPct}%${existingTotal > 0 ? ` (${existingTotal} logged)` : ''}`
                  : existingTotalDuration > 0
                    ? `${existingTotalDuration} min total`
                    : 'Ready to log'}
              </span>
            </div>
            {isMeasurable && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/[0.08]">
                <div
                  className={`h-full rounded-full transition-all ${
                    previewStatus === 'Done' ? 'bg-emerald-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Existing Individual Logs for this Date */}
          {existingLogs.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>
                  Logged entries ({existingLogs.length}) — each exports as its own Excel row
                </span>
              </div>
              <ul className="max-h-36 divide-y divide-slate-200/70 overflow-y-auto rounded-lg border border-slate-200/80 bg-slate-50/50 dark:divide-white/[0.06] dark:border-white/[0.07] dark:bg-[#111318]">
                {existingLogs.map((log, idx) => {
                  const spanLabel =
                    log.startDate && log.endDate && log.startDate !== log.endDate
                      ? `${log.startDate} ${log.startTime || ''} → ${log.endDate} ${log.endTime || ''}`
                      : `${log.startTime || '—'} → ${log.endTime || '—'}`;
                  const logVal = computeHabitLogValue(habit, log);
                  return (
                    <li
                      key={log.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-slate-700 dark:text-slate-200">
                          #{idx + 1} · {spanLabel}
                        </p>
                        <p className="truncate text-slate-500 dark:text-slate-400">
                          {isMeasurable && logVal > 0
                            ? `${logVal} ${habit.unit || ''}`
                            : log.durationMin
                              ? `${log.durationMin} min`
                              : 'Logged'}
                          {isMeasurable && log.durationMin
                            ? ` · ${log.durationMin} min`
                            : ''}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </p>
                      </div>
                      {onDeleteLog && (
                        <button
                          type="button"
                          onClick={() => onDeleteLog(habit.id, ymd, log.id)}
                          aria-label={`Remove log ${idx + 1}`}
                          title="Delete this log entry"
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {isMeasurable && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {existingLogs.length > 0
                  ? `Add to Total (${habit.unit || 'units'})`
                  : `Amount (${habit.unit || 'units'})`}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                autoFocus
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder={
                  remainingToTarget > 0 ? `${remainingToTarget} left to reach ${target}` : `0 – ${target}`
                }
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
                {remainingToTarget > 0 && remainingToTarget < target && (
                  <button
                    type="button"
                    onClick={() => setValueInput(String(remainingToTarget))}
                    className="rounded-md border border-emerald-500/40 px-2.5 py-1 text-xs font-medium text-emerald-600 hover:bg-emerald-500/10 dark:text-emerald-400"
                  >
                    Remaining ({remainingToTarget})
                  </button>
                )}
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

          {/* Start & End Date + Time (Supports overnight spans) */}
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
                Spans {startDate} → {endDate} (exported directly to Start Date &amp; End Date in Excel).
              </p>
            )}
            {durationUnit && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Every entry logs immediately as its own Excel row and totals here automatically
                toward {target} {habit.unit}.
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
              placeholder="Optional note for this session..."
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
              {onClear && existingEntry && (
                <button
                  type="button"
                  onClick={() => {
                    onClear(habit.id, ymd);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-rose-500 hover:bg-rose-500/10 dark:border-white/[0.09]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Day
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
                className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                  previewStatus === 'Done'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-blue-600 hover:bg-blue-500'
                }`}
              >
                {existingLogs.length > 0 && <Plus className="h-3.5 w-3.5" />}
                {existingLogs.length > 0
                  ? 'Add Log'
                  : previewStatus === 'Done'
                    ? 'Log Habit'
                    : 'Log Progress'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
