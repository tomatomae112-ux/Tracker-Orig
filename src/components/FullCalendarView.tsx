import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  CalendarViewMode,
  GoogleCalendarItem,
  Habit,
  ProjectFolder,
  ProjectTask,
  UpcomingCalendarEvent,
} from '../types';
import { getHabitColorHex } from '../utils/habitStyle';
import {
  addDaysToYmd,
  formatClockTime12h,
  formatManilaDate,
  formatManilaOffsetIso,
  formatTimeShort,
  getHabitDayStatus,
  getHabitSlotCompletedAt,
  getLocalTodayYmd,
  getManilaParts,
  getYmdFromIso,
  isHabitScheduledOnDate,
  makeManilaDate,
  toLocalYmd,
} from '../utils/time';
import { HabitCircleGlyph } from './QuickHabitsCard';

interface FullCalendarViewProps {
  calendars: GoogleCalendarItem[];
  hiddenCalendarIds: Record<string, boolean>;
  events: UpcomingCalendarEvent[];
  folders: ProjectFolder[];
  habits?: Habit[];
  viewMode: CalendarViewMode;
  anchorDate: Date;
  isGoogleConnected: boolean;
  isLoadingEvents: boolean;
  isOnline: boolean;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  onChangeAnchorDate: (date: Date) => void;
  onToggleCalendarVisibility: (calendarId: string) => void;
  onRefreshEvents: () => void;
  onSelectEvent: (event: UpcomingCalendarEvent) => void;
  onCreateFromSlot: (slotDate: Date) => void;
  onSelectTaskForFocus: (task: ProjectTask, folderTitle: string) => void;
  onRescheduleEvent?: (
    ev: UpcomingCalendarEvent,
    newStartIso: string,
    newEndIso: string,
  ) => Promise<void>;
  onRescheduleTaskDue?: (task: ProjectTask, newDueYmd: string) => Promise<void>;
  onToggleHabitDate?: (habitId: string, ymd: string) => void;
  onToggleHabitSlot?: (habitId: string, ymd: string, slotId: string) => void;
  onOpenHabitsTab?: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function startOfWeek(date: Date): Date {
  const p = getManilaParts(date);
  return makeManilaDate(p.year, p.month, p.day - p.dayOfWeek);
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export const FullCalendarView: React.FC<FullCalendarViewProps> = ({
  calendars,
  hiddenCalendarIds,
  events,
  folders,
  habits = [],
  viewMode,
  anchorDate,
  isGoogleConnected,
  isLoadingEvents,
  isOnline,
  onChangeViewMode,
  onChangeAnchorDate,
  onToggleCalendarVisibility,
  onRefreshEvents,
  onSelectEvent,
  onCreateFromSlot,
  onSelectTaskForFocus,
  onRescheduleEvent,
  onRescheduleTaskDue,
  onToggleHabitDate,
  onToggleHabitSlot,
  onOpenHabitsTab,
}) => {
  const [showHiddenFilters, setShowHiddenFilters] = useState(true);
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);
  const todayYmd = getLocalTodayYmd();

  const visibleEvents = useMemo(
    () => events.filter((ev) => !hiddenCalendarIds[ev.calendarId]),
    [events, hiddenCalendarIds],
  );

  // Lookup maps for drag-drop & date grid
  const { eventsByYmd, tasksByYmd, eventLookup, taskLookup } = useMemo(() => {
    const evMap = new Map<string, UpcomingCalendarEvent[]>();
    const evByKey = new Map<string, UpcomingCalendarEvent>();
    for (const ev of visibleEvents) {
      evByKey.set(`${ev.calendarId}:${ev.id}`, ev);
      const ymd = getYmdFromIso(ev.start);
      if (!ymd) continue;
      const list = evMap.get(ymd) || [];
      list.push(ev);
      evMap.set(ymd, list);
    }

    const tMap = new Map<string, Array<{ task: ProjectTask; folderTitle: string }>>();
    const tById = new Map<string, ProjectTask>();
    for (const folder of folders) {
      for (const t of folder.tasks) {
        tById.set(t.id, t);
        if (!t.due || t.status === 'completed' || t.deletedAt) continue;
        const list = tMap.get(t.due) || [];
        list.push({ task: t, folderTitle: folder.title });
        tMap.set(t.due, list);
      }
    }

    return {
      eventsByYmd: evMap,
      tasksByYmd: tMap,
      eventLookup: evByKey,
      taskLookup: tById,
    };
  }, [visibleEvents, folders]);

  const navigate = (delta: number) => {
    const p = getManilaParts(anchorDate);
    let next: Date;
    if (viewMode === 'day') {
      next = makeManilaDate(p.year, p.month, p.day + delta);
    } else if (viewMode === 'week') {
      next = makeManilaDate(p.year, p.month, p.day + delta * 7);
    } else if (viewMode === 'month') {
      const targetDaysInMonth = getManilaParts(makeManilaDate(p.year, p.month + delta + 1, 0)).day;
      next = makeManilaDate(p.year, p.month + delta, Math.min(p.day, targetDaysInMonth));
    } else {
      next = makeManilaDate(p.year + delta, p.month, p.day);
    }
    onChangeAnchorDate(next);
  };

  const periodTitle = useMemo(() => {
    if (viewMode === 'day') {
      return formatManilaDate(anchorDate, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      const s = startOfWeek(anchorDate);
      const sp = getManilaParts(s);
      const e = makeManilaDate(sp.year, sp.month, sp.day + 6);
      const sText = formatManilaDate(s, { month: 'short', day: 'numeric' });
      const eText = formatManilaDate(e, { month: 'short', day: 'numeric', year: 'numeric' });
      return `${sText} – ${eText}`;
    }
    if (viewMode === 'month') {
      return formatManilaDate(anchorDate, { month: 'long', year: 'numeric' });
    }
    return String(getManilaParts(anchorDate).year);
  }, [anchorDate, viewMode]);

  const handleDropOnDayOrHour = async (
    e: React.DragEvent,
    targetYmd: string,
    targetHour?: number,
  ) => {
    e.preventDefault();
    setDragTargetKey(null);

    const calKey = e.dataTransfer.getData('application/cadence-cal-event');
    if (calKey && onRescheduleEvent) {
      const ev = eventLookup.get(calKey);
      if (!ev || ev.canEdit === false) return;

      const [y, m, d] = targetYmd.split('-').map(Number);

      if (ev.isAllDay) {
        const oldStartYmd = getYmdFromIso(ev.start) || targetYmd;
        if (oldStartYmd === targetYmd) return;
        const oldEndYmd = getYmdFromIso(ev.end) || addDaysToYmd(oldStartYmd, 1);
        const [sy, sm, sd] = oldStartYmd.split('-').map(Number);
        const [ey, em, ed] = oldEndYmd.split('-').map(Number);
        const oldStartMs = makeManilaDate(sy, sm, sd).getTime();
        const oldEndMs = makeManilaDate(ey, em, ed).getTime();
        const spanDays = Math.max(1, Math.round((oldEndMs - oldStartMs) / 86400000));
        await onRescheduleEvent(ev, targetYmd, addDaysToYmd(targetYmd, spanDays));
        return;
      }

      const oldStart = new Date(ev.start);
      const oldEnd = new Date(ev.end);
      const oldStartParts = getManilaParts(oldStart);
      if (targetHour === undefined && getYmdFromIso(ev.start) === targetYmd) {
        return;
      }
      const durationMs = Math.max(30 * 60000, oldEnd.getTime() - oldStart.getTime());

      const newStart = makeManilaDate(
        y,
        m,
        d,
        targetHour !== undefined ? targetHour : oldStartParts.hour,
        targetHour !== undefined ? 0 : oldStartParts.minute,
        0,
      );
      if (newStart.getTime() === oldStart.getTime()) return;
      const newEnd = new Date(newStart.getTime() + durationMs);
      await onRescheduleEvent(
        ev,
        formatManilaOffsetIso(newStart),
        formatManilaOffsetIso(newEnd),
      );
      return;
    }

    const taskId = e.dataTransfer.getData('application/cadence-cal-task');
    if (taskId && onRescheduleTaskDue) {
      const task = taskLookup.get(taskId);
      if (task && task.due !== targetYmd) {
        await onRescheduleTaskDue(task, targetYmd);
      }
    }
  };

  const renderTimedColumn = (dayDate: Date, isCompactWeek = false) => {
    const ymd = toLocalYmd(dayDate);
    const dayEvents = (eventsByYmd.get(ymd) || []).filter((ev) => !ev.isAllDay);
    const rowHeight = 48; // 48px per hour = 1152px total

    return (
      <div className="relative" style={{ height: `${24 * rowHeight}px` }}>
        {HOURS.map((hour) => {
          const slotKey = `${ymd}:${hour}`;
          const isDropSlot = dragTargetKey === slotKey;
          return (
            <button
              key={hour}
              type="button"
              onDragOver={(e) => {
                e.preventDefault();
                setDragTargetKey(slotKey);
              }}
              onDragLeave={() => setDragTargetKey(null)}
              onDrop={(e) => handleDropOnDayOrHour(e, ymd, hour)}
              onClick={() => {
                const dp = getManilaParts(dayDate);
                onCreateFromSlot(makeManilaDate(dp.year, dp.month, dp.day, hour, 0, 0));
              }}
              aria-label={`Create event on ${ymd} at ${formatHourLabel(hour)}`}
              className={`w-full block border-b border-slate-100 dark:border-white/[0.05] transition-colors text-left ${
                isDropSlot
                  ? 'bg-blue-500/20'
                  : 'hover:bg-blue-50/40 dark:hover:bg-blue-500/5'
              }`}
              style={{ height: `${rowHeight}px` }}
            />
          );
        })}

        {dayEvents.map((ev) => {
          const startD = new Date(ev.start);
          const endD = new Date(ev.end);
          const startParts = getManilaParts(startD);
          const startMin = startParts.hour * 60 + startParts.minute;
          const durationMin = Math.max(
            30,
            Math.round((endD.getTime() - startD.getTime()) / 60000),
          );
          const topPx = (startMin / 60) * rowHeight;
          const heightPx = Math.max(24, (durationMin / 60) * rowHeight);
          const color = ev.calendarColor || '#6366f1';

          return (
            <button
              key={`${ev.calendarId}-${ev.id}`}
              type="button"
              draggable={ev.canEdit !== false}
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  'application/cadence-cal-event',
                  `${ev.calendarId}:${ev.id}`,
                );
              }}
              onClick={() => onSelectEvent(ev)}
              style={{
                top: `${topPx}px`,
                height: `${heightPx}px`,
                backgroundColor: `${color}22`,
                borderColor: color,
              }}
              className="absolute left-1 right-1 rounded-md border px-2 py-1 text-left overflow-hidden hover:brightness-110 transition-all z-10 cursor-grab active:cursor-grabbing"
            >
              <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate leading-tight">
                {ev.summary}
              </p>
              {!isCompactWeek && heightPx >= 38 && (
                <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
                  {formatTimeShort(ev.start)} – {formatTimeShort(ev.end)}
                </p>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const monthGridDays = useMemo(() => {
    const ap = getManilaParts(anchorDate);
    const first = makeManilaDate(ap.year, ap.month, 1);
    const startOffset = getManilaParts(first).dayOfWeek;
    return Array.from({ length: 42 }, (_, i) =>
      makeManilaDate(ap.year, ap.month, 1 - startOffset + i),
    );
  }, [anchorDate]);

  return (
    <div className="space-y-5">
      {/* Calendar Header & Controls */}
      <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#111318] overflow-hidden">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Previous period"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeAnchorDate(new Date())}
                className="px-3 py-1.5 text-xs font-medium border-x border-slate-200 dark:border-white/[0.09] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-800 dark:text-slate-200 transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Next period"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white ml-1">
              {periodTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 max-w-full">
            {/* Day / Week / Month / Year Switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#111318] rounded-lg max-w-full overflow-x-auto">
              {(['day', 'week', 'month', 'year'] as CalendarViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeViewMode(mode)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === mode
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onCreateFromSlot(new Date())}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </button>

            {isGoogleConnected && (
              <button
                type="button"
                onClick={onRefreshEvents}
                disabled={isLoadingEvents || !isOnline}
                aria-label="Refresh Google Calendar events"
                className="p-2 rounded-lg border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05] disabled:opacity-50 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoadingEvents ? 'animate-spin' : ''}`}
                />
              </button>
            )}
          </div>
        </div>

        {/* One-Tap Calendar Visibility Toggles */}
        {calendars.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHiddenFilters((v) => !v)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1"
            >
              Calendars ({calendars.length}) · Drag events or tasks to reschedule:
            </button>
            {showHiddenFilters &&
              calendars.map((cal) => {
                const isHidden = Boolean(hiddenCalendarIds[cal.id]);
                const color = cal.backgroundColor || '#6366f1';
                return (
                  <button
                    key={cal.id}
                    type="button"
                    onClick={() => onToggleCalendarVisibility(cal.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isHidden
                        ? 'border-slate-200 dark:border-white/[0.06] text-slate-400 dark:text-slate-500 bg-transparent opacity-60'
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#13161D] text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="max-w-[140px] truncate">{cal.summary}</span>
                    {isHidden ? (
                      <EyeOff className="w-3 h-3 opacity-70" />
                    ) : (
                      <Eye className="w-3 h-3 opacity-70" />
                    )}
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {!isGoogleConnected && visibleEvents.length === 0 && (
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl px-6 py-8 text-center">
          <CalendarIcon className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
            Connect Google to view your calendars
          </p>
        </div>
      )}

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
          {(() => {
            const ymd = toLocalYmd(anchorDate);
            const allDayEvs = (eventsByYmd.get(ymd) || []).filter((ev) => ev.isAllDay);
            const dayTasks = tasksByYmd.get(ymd) || [];
            const dayHabits = habits.filter((h) => isHabitScheduledOnDate(h, ymd));
            return (
              <>
                {(allDayEvs.length > 0 || dayTasks.length > 0 || dayHabits.length > 0) && (
                  <div className="px-4 py-3 bg-slate-50/70 dark:bg-[#1D212B]/65 border-b border-slate-200/80 dark:border-white/[0.07] space-y-2">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      All-day, Habits & Tasks Due
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {allDayEvs.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          draggable={ev.canEdit !== false}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/cadence-cal-event',
                              `${ev.calendarId}:${ev.id}`,
                            );
                          }}
                          onClick={() => onSelectEvent(ev)}
                          style={{ borderColor: ev.calendarColor || '#6366f1' }}
                          className="px-2.5 py-1 rounded-md border bg-white dark:bg-[#13161D] text-xs font-medium text-slate-800 dark:text-slate-100 cursor-grab"
                        >
                          {ev.summary}
                        </button>
                      ))}
                      {dayTasks.map(({ task, folderTitle }) => (
                        <button
                          key={task.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/cadence-cal-task', task.id);
                          }}
                          onClick={() => onSelectTaskForFocus(task, folderTitle)}
                          className="px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/15 text-xs font-medium text-blue-700 dark:text-blue-300 cursor-grab"
                        >
                          Task: {task.title}
                        </button>
                      ))}
                      {dayHabits.map((habit) => {
                        const dayStatus = getHabitDayStatus(habit, ymd);
                        const colorHex = getHabitColorHex(habit.accent);
                        const isMeasurable =
                          habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
                        const slots =
                          !isMeasurable && habit.routineSlots ? habit.routineSlots : [];

                        if (slots.length > 1) {
                          return (
                            <div
                              key={`day-habit-${habit.id}`}
                              className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#13161D] text-xs"
                            >
                              <HabitCircleGlyph
                                status={dayStatus.status}
                                accent={habit.accent}
                                ratio={dayStatus.ratio}
                                size={15}
                              />
                              <span className="font-medium text-slate-800 dark:text-slate-100">
                                {habit.title}
                              </span>
                              <span
                                style={{ color: colorHex }}
                                className="font-mono tabular-nums text-[10px] font-semibold"
                              >
                                {dayStatus.value}/{dayStatus.target}
                              </span>
                              {slots.map((slot) => {
                                const slotDone = dayStatus.completedSlotIds.includes(slot.id);
                                const slotAt = slotDone
                                  ? getHabitSlotCompletedAt(habit, ymd, slot.id)
                                  : undefined;
                                return (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => onToggleHabitSlot?.(habit.id, ymd, slot.id)}
                                    title={
                                      slotAt
                                        ? `${slot.label} · Done ${formatTimeShort(slotAt)}`
                                        : slot.scheduledTime
                                          ? `${slot.label} · ${formatClockTime12h(slot.scheduledTime)}`
                                          : slot.label
                                    }
                                    style={
                                      slotDone
                                        ? {
                                            backgroundColor: `${colorHex}22`,
                                            borderColor: `${colorHex}70`,
                                            color: colorHex,
                                          }
                                        : undefined
                                    }
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium transition-colors ${
                                      slotDone
                                        ? ''
                                        : 'border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                                    }`}
                                  >
                                    {slot.label}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        }

                        const doneAt =
                          dayStatus.status !== 'none' && dayStatus.entry?.completedAt
                            ? formatTimeShort(dayStatus.entry.completedAt)
                            : null;
                        return (
                          <button
                            key={`day-habit-${habit.id}`}
                            type="button"
                            onClick={() =>
                              isMeasurable
                                ? onOpenHabitsTab?.()
                                : onToggleHabitDate?.(habit.id, ymd)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#13161D] text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-blue-500/40"
                          >
                            <HabitCircleGlyph
                              status={dayStatus.status}
                              accent={habit.accent}
                              ratio={dayStatus.ratio}
                              size={15}
                            />
                            <span>{habit.title}</span>
                            {dayStatus.status === 'partial' && (
                              <span
                                style={{ color: colorHex }}
                                className="font-mono tabular-nums text-[10px] font-semibold"
                              >
                                {dayStatus.value}/{dayStatus.target}
                              </span>
                            )}
                            {doneAt && (
                              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                                {doneAt}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="max-h-[620px] overflow-y-auto grid grid-cols-[64px_1fr]">
                  <div className="border-r border-slate-200/80 dark:border-white/[0.07] bg-slate-50/40 dark:bg-[#13161D]">
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="h-[48px] pr-2 pt-1 text-right text-[11px] text-slate-400 dark:text-slate-500 tabular-nums"
                      >
                        {formatHourLabel(hour)}
                      </div>
                    ))}
                  </div>
                  {renderTimedColumn(anchorDate, false)}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden overflow-x-auto">
          {(() => {
            const weekStart = startOfWeek(anchorDate);
            const wsp = getManilaParts(weekStart);
            const weekDays = Array.from({ length: 7 }, (_, i) =>
              makeManilaDate(wsp.year, wsp.month, wsp.day + i),
            );

            return (
              <div className="min-w-[760px]">
                {/* Week Header */}
                <div className="grid grid-cols-[64px_repeat(7,1fr)] border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#1D212B]/65">
                  <div className="border-r border-slate-200/80 dark:border-white/[0.07] p-2" />
                  {weekDays.map((d) => {
                    const dp = getManilaParts(d);
                    const ymd = toLocalYmd(d);
                    const isToday = ymd === todayYmd;
                    const allDayEvs = (eventsByYmd.get(ymd) || []).filter((ev) => ev.isAllDay);
                    const dayTasks = tasksByYmd.get(ymd) || [];
                    const dayHabits = habits.filter((h) => isHabitScheduledOnDate(h, ymd));
                    const isDropCol = dragTargetKey === `week-head:${ymd}`;

                    return (
                      <div
                        key={ymd}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragTargetKey(`week-head:${ymd}`);
                        }}
                        onDragLeave={() => setDragTargetKey(null)}
                        onDrop={(e) => handleDropOnDayOrHour(e, ymd)}
                        className={`p-2 border-r last:border-r-0 border-slate-200/80 dark:border-white/[0.07] transition-colors ${
                          isDropCol ? 'bg-blue-500/15' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onChangeAnchorDate(d);
                            onChangeViewMode('day');
                          }}
                          className="flex items-center gap-1.5 text-left"
                        >
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {WEEKDAYS[dp.dayOfWeek]}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-semibold tabular-nums ${
                              isToday
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {dp.day}
                          </span>
                        </button>

                        {(allDayEvs.length > 0 || dayTasks.length > 0 || dayHabits.length > 0) && (
                          <div className="mt-1.5 space-y-1">
                            {allDayEvs.slice(0, 2).map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                draggable={ev.canEdit !== false}
                                onDragStart={(e) => {
                                  e.dataTransfer.setData(
                                    'application/cadence-cal-event',
                                    `${ev.calendarId}:${ev.id}`,
                                  );
                                }}
                                onClick={() => onSelectEvent(ev)}
                                style={{ borderColor: ev.calendarColor || '#6366f1' }}
                                className="w-full px-1.5 py-0.5 rounded border bg-white dark:bg-[#13161D] text-[10px] font-medium text-slate-800 dark:text-slate-100 truncate text-left cursor-grab"
                              >
                                {ev.summary}
                              </button>
                            ))}
                            {dayTasks.slice(0, 2).map(({ task, folderTitle }) => (
                              <button
                                key={task.id}
                                type="button"
                                draggable
                                onDragStart={(e) => {
                                  e.dataTransfer.setData(
                                    'application/cadence-cal-task',
                                    task.id,
                                  );
                                }}
                                onClick={() => onSelectTaskForFocus(task, folderTitle)}
                                className="w-full px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-500/15 text-[10px] font-medium text-blue-700 dark:text-blue-300 truncate text-left cursor-grab"
                              >
                                {task.title}
                              </button>
                            ))}
                            {dayHabits.slice(0, 2).map((habit) => {
                              const hSt = getHabitDayStatus(habit, ymd);
                              const hex = getHabitColorHex(habit.accent);
                              return (
                                <button
                                  key={`wk-h-${habit.id}-${ymd}`}
                                  type="button"
                                  onClick={() => {
                                    onChangeAnchorDate(d);
                                    onChangeViewMode('day');
                                  }}
                                  className="w-full px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-white/[0.07] bg-white dark:bg-[#13161D] text-[10px] font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between gap-1 text-left"
                                >
                                  <span className="inline-flex items-center gap-1 min-w-0">
                                    <HabitCircleGlyph
                                      status={hSt.status}
                                      accent={habit.accent}
                                      ratio={hSt.ratio}
                                      size={11}
                                    />
                                    <span className="truncate">{habit.title}</span>
                                  </span>
                                  {hSt.status === 'partial' && (
                                    <span
                                      style={{ color: hex }}
                                      className="font-mono tabular-nums text-[9px] font-semibold shrink-0"
                                    >
                                      {hSt.value}/{hSt.target}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Week Hourly Grid */}
                <div className="max-h-[580px] overflow-y-auto grid grid-cols-[64px_repeat(7,1fr)]">
                  <div className="border-r border-slate-200/80 dark:border-white/[0.07] bg-slate-50/40 dark:bg-[#13161D]">
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="h-[48px] pr-2 pt-1 text-right text-[11px] text-slate-400 dark:text-slate-500 tabular-nums"
                      >
                        {formatHourLabel(hour)}
                      </div>
                    ))}
                  </div>
                  {weekDays.map((d) => (
                    <div
                      key={toLocalYmd(d)}
                      className="border-r last:border-r-0 border-slate-200/80 dark:border-white/[0.07]"
                    >
                      {renderTimedColumn(d, true)}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#1D212B]/65">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-1 sm:px-3 py-2 sm:py-2.5 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 text-center border-r last:border-r-0 border-slate-200/80 dark:border-white/[0.07]"
              >
                <span className="sm:hidden">{day.charAt(0)}</span>
                <span className="hidden sm:inline">{day}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {monthGridDays.map((d) => {
              const dp = getManilaParts(d);
              const ymd = toLocalYmd(d);
              const inCurrentMonth = dp.month === getManilaParts(anchorDate).month;
              const isToday = ymd === todayYmd;
              const dayEvents = eventsByYmd.get(ymd) || [];
              const dayTasks = tasksByYmd.get(ymd) || [];
              const dayHabits = habits.filter((h) => isHabitScheduledOnDate(h, ymd));
              const isDropDay = dragTargetKey === `month:${ymd}`;
              const totalCount = dayEvents.length + dayTasks.length + dayHabits.length;

              return (
                <div
                  key={ymd}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTargetKey(`month:${ymd}`);
                  }}
                  onDragLeave={() => setDragTargetKey(null)}
                  onDrop={(e) => handleDropOnDayOrHour(e, ymd)}
                  className={`min-h-[72px] sm:min-h-[112px] p-1 sm:p-2 border-b border-r border-slate-200/80 dark:border-white/[0.06] flex flex-col gap-1 transition-colors ${
                    isDropDay
                      ? 'bg-blue-500/15 ring-1 ring-inset ring-blue-500'
                      : inCurrentMonth
                        ? 'bg-white dark:bg-[#171A21]'
                        : 'bg-slate-50/50 dark:bg-[#13161D] opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeAnchorDate(d);
                        onChangeViewMode('day');
                      }}
                      className={`w-6 h-6 rounded-full text-[11px] sm:text-xs font-semibold tabular-nums flex items-center justify-center transition-colors ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {dp.day}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onCreateFromSlot(makeManilaDate(dp.year, dp.month, dp.day, 9, 0, 0));
                      }}
                      aria-label={`Add event on ${ymd}`}
                      className="hidden sm:inline-flex p-1 rounded text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-500/15"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Mobile compact indicators (tap opens Day view) */}
                  {totalCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeAnchorDate(d);
                        onChangeViewMode('day');
                      }}
                      className="sm:hidden flex flex-wrap items-center gap-1 pt-0.5 text-left"
                      aria-label={`${totalCount} items on ${ymd}`}
                    >
                      {dayEvents.slice(0, 3).map((ev) => (
                        <span
                          key={`m-dot-${ev.id}`}
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: ev.calendarColor || '#6366f1' }}
                        />
                      ))}
                      {dayTasks.slice(0, 2).map(({ task }) => (
                        <span
                          key={`mt-dot-${task.id}`}
                          className="w-1.5 h-1.5 rounded-sm bg-blue-500 shrink-0"
                        />
                      ))}
                      {dayHabits.slice(0, 2).map((h) => (
                        <span
                          key={`mh-dot-${h.id}`}
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: getHabitColorHex(h.accent) }}
                        />
                      ))}
                      <span className="text-[9px] font-mono tabular-nums text-slate-400 dark:text-slate-500 leading-none">
                        {totalCount}
                      </span>
                    </button>
                  )}

                  <div className="hidden sm:block space-y-1 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => {
                      const color = ev.calendarColor || '#6366f1';
                      return (
                        <button
                          key={`${ev.calendarId}-${ev.id}`}
                          type="button"
                          draggable={ev.canEdit !== false}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/cadence-cal-event',
                              `${ev.calendarId}:${ev.id}`,
                            );
                          }}
                          onClick={() => onSelectEvent(ev)}
                          style={{
                            backgroundColor: `${color}20`,
                            borderColor: `${color}66`,
                          }}
                          className="w-full px-1.5 py-0.5 rounded border text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate text-left hover:brightness-110 cursor-grab active:cursor-grabbing"
                        >
                          {!ev.isAllDay && (
                            <span className="opacity-70 mr-1 tabular-nums">
                              {formatTimeShort(ev.start)}
                            </span>
                          )}
                          {ev.summary}
                        </button>
                      );
                    })}

                    {dayTasks.slice(0, 2).map(({ task, folderTitle }) => (
                      <button
                        key={task.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/cadence-cal-task', task.id);
                        }}
                        onClick={() => onSelectTaskForFocus(task, folderTitle)}
                        className="w-full px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-[11px] font-medium text-blue-700 dark:text-blue-300 truncate text-left cursor-grab active:cursor-grabbing"
                      >
                        {task.title}
                      </button>
                    ))}

                    {dayHabits.slice(0, 2).map((habit) => {
                      const hSt = getHabitDayStatus(habit, ymd);
                      const hex = getHabitColorHex(habit.accent);
                      return (
                        <button
                          key={`mo-h-${habit.id}-${ymd}`}
                          type="button"
                          onClick={() => {
                            onChangeAnchorDate(d);
                            onChangeViewMode('day');
                          }}
                          className="w-full px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#13161D] text-[10px] font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between gap-1 text-left hover:border-blue-500/40"
                        >
                          <span className="inline-flex items-center gap-1 min-w-0">
                            <HabitCircleGlyph
                              status={hSt.status}
                              accent={habit.accent}
                              ratio={hSt.ratio}
                              size={11}
                            />
                            <span className="truncate">{habit.title}</span>
                          </span>
                          {hSt.status === 'partial' && (
                            <span
                              style={{ color: hex }}
                              className="font-mono tabular-nums text-[9px] font-semibold shrink-0"
                            >
                              {hSt.value}/{hSt.target}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {totalCount > 5 && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeAnchorDate(d);
                          onChangeViewMode('day');
                        }}
                        className="text-[10px] font-medium text-slate-500 dark:text-slate-400 pl-1"
                      >
                        +{totalCount - Math.min(2, dayEvents.length) - Math.min(2, dayTasks.length) - Math.min(2, dayHabits.length)} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* YEAR VIEW */}
      {viewMode === 'year' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {MONTHS.map((monthName, monthIdx) => {
            const year = getManilaParts(anchorDate).year;
            const monthNum = monthIdx + 1;
            const first = makeManilaDate(year, monthNum, 1);
            const daysInMonth = getManilaParts(makeManilaDate(year, monthNum + 1, 0)).day;
            const leadingBlanks = getManilaParts(first).dayOfWeek;

            return (
              <div
                key={monthName}
                className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    onChangeAnchorDate(makeManilaDate(year, monthNum, 1));
                    onChangeViewMode('month');
                  }}
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-500 mb-3 transition-colors"
                >
                  {monthName}
                </button>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400 dark:text-slate-500 mb-1">
                  {WEEKDAYS.map((w) => (
                    <span key={w}>{w.charAt(0)}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {Array.from({ length: leadingBlanks }).map((_, idx) => (
                    <span key={`b-${idx}`} />
                  ))}

                  {Array.from({ length: daysInMonth }, (_, idx) => {
                    const dayNum = idx + 1;
                    const d = makeManilaDate(year, monthNum, dayNum);
                    const ymd = toLocalYmd(d);
                    const isToday = ymd === todayYmd;
                    const hasEvents = (eventsByYmd.get(ymd)?.length || 0) > 0;
                    const hasTasks = (tasksByYmd.get(ymd)?.length || 0) > 0;

                    return (
                      <button
                        key={ymd}
                        type="button"
                        onClick={() => {
                          onChangeAnchorDate(d);
                          onChangeViewMode('day');
                        }}
                        className={`h-7 rounded-md text-xs tabular-nums flex flex-col items-center justify-center transition-colors ${
                          isToday
                            ? 'bg-blue-600 text-white font-semibold'
                            : hasEvents || hasTasks
                              ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium hover:bg-blue-100 dark:hover:bg-blue-500/25'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{dayNum}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
