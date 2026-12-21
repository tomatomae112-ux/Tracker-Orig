import React, { useMemo, useState } from 'react';
import { Calendar, Check, CheckSquare, Flame, Pin, Play } from 'lucide-react';
import {
  FocusItem,
  Habit,
  ProjectFolder,
  ProjectTask,
  UpcomingCalendarEvent,
} from '../types';
import { HabitIconGlyph, getHabitColorHex } from '../utils/habitStyle';
import {
  formatClockTime12h,
  formatDayHeadingFromYmd,
  formatHabitScheduleLabel,
  formatHMS,
  formatTimeShort,
  getHabitDayStatus,
  getHabitSlotCompletedAt,
  getHabitSlotStreaks,
  getHabitStreaks,
  getLocalOffsetYmd,
  getLocalTodayYmd,
  getYmdFromIso,
  isHabitScheduledOnDate,
  makeManilaDate,
} from '../utils/time';
import { PriorityBadge } from './PriorityBadge';
import { HabitCircleGlyph } from './QuickHabitsCard';

type TimelineFilter = 'today' | 'upcoming';

type TimelineEntry =
  | {
      kind: 'event';
      sortKey: number;
      dayYmd: string;
      event: UpcomingCalendarEvent;
    }
  | {
      kind: 'task';
      sortKey: number;
      dayYmd: string;
      task: ProjectTask;
      folderTitle: string;
    }
  | {
      kind: 'habit';
      sortKey: number;
      dayYmd: string;
      habit: Habit;
    };

interface DailyTimelineProps {
  events: UpcomingCalendarEvent[];
  hiddenCalendarIds: Record<string, boolean>;
  folders: ProjectFolder[];
  habits?: Habit[];
  activeFocusId: string | null;
  isTimerRunning: boolean;
  liveTimerSeconds: number;
  onStartFocusItem: (item: FocusItem) => void;
  onEditEvent: (event: UpcomingCalendarEvent) => void;
  onPinCountdown: (event: UpcomingCalendarEvent) => void;
  onToggleHabitDate?: (habitId: string, ymd: string) => void;
  onToggleHabitSlot?: (habitId: string, ymd: string, slotId: string) => void;
}

export const DailyTimeline: React.FC<DailyTimelineProps> = ({
  events,
  hiddenCalendarIds,
  folders,
  habits = [],
  activeFocusId,
  isTimerRunning,
  liveTimerSeconds,
  onStartFocusItem,
  onEditEvent,
  onPinCountdown,
  onToggleHabitDate,
  onToggleHabitSlot,
}) => {
  const [filter, setFilter] = useState<TimelineFilter>('today');
  const todayYmd = getLocalTodayYmd();
  const next7Ymd = getLocalOffsetYmd(7);

  const groupedDays = useMemo(() => {
    const entries: TimelineEntry[] = [];

    for (const ev of events) {
      if (hiddenCalendarIds[ev.calendarId]) continue;
      const dayYmd = getYmdFromIso(ev.start) || todayYmd;
      if (filter === 'today' && dayYmd !== todayYmd) continue;
      if (filter === 'upcoming' && (dayYmd < todayYmd || dayYmd > next7Ymd)) continue;
      entries.push({
        kind: 'event',
        sortKey: new Date(ev.start).getTime(),
        dayYmd,
        event: ev,
      });
    }

    for (const folder of folders) {
      for (const task of folder.tasks) {
        const effectiveDate = task.plannedDate || task.due;
        if (task.status === 'completed' || !effectiveDate) continue;
        if (filter === 'today' && effectiveDate !== todayYmd) continue;
        if (filter === 'upcoming' && (effectiveDate < todayYmd || effectiveDate > next7Ymd)) continue;
        const [y, m, d] = effectiveDate.split('-').map(Number);
        let sortHour = 8;
        let sortMinute = 0;
        if (task.plannedTime && /^\d{2}:\d{2}/.test(task.plannedTime)) {
          const [hh, mm] = task.plannedTime.split(':').map(Number);
          sortHour = hh;
          sortMinute = mm;
        }
        const daySort = makeManilaDate(y, m, d, sortHour, sortMinute, 0).getTime();
        entries.push({
          kind: 'task',
          sortKey: daySort,
          dayYmd: effectiveDate,
          task,
          folderTitle: folder.title,
        });
      }
    }

    if (habits.length > 0) {
      const targetDays =
        filter === 'today'
          ? [todayYmd]
          : Array.from({ length: 8 }, (_, idx) => getLocalOffsetYmd(idx));

      for (const dayYmd of targetDays) {
        const [y, m, d] = dayYmd.split('-').map(Number);
        for (const habit of habits) {
          if (!isHabitScheduledOnDate(habit, dayYmd)) continue;
          const firstSlotTime = habit.routineSlots?.[0]?.scheduledTime;
          const timeStr = habit.scheduledTime || firstSlotTime;
          let sortHour = 7;
          let sortMinute = 30;
          if (timeStr && /^\d{2}:\d{2}/.test(timeStr)) {
            const [hh, mm] = timeStr.split(':').map(Number);
            sortHour = hh;
            sortMinute = mm;
          }
          entries.push({
            kind: 'habit',
            sortKey: makeManilaDate(y, m, d, sortHour, sortMinute, 0).getTime(),
            dayYmd,
            habit,
          });
        }
      }
    }

    entries.sort((a, b) => {
      if (a.dayYmd !== b.dayYmd) return a.dayYmd.localeCompare(b.dayYmd);
      return a.sortKey - b.sortKey;
    });

    const groups = new Map<string, TimelineEntry[]>();
    for (const entry of entries) {
      const list = groups.get(entry.dayYmd) || [];
      list.push(entry);
      groups.set(entry.dayYmd, list);
    }

    return Array.from(groups.entries());
  }, [events, hiddenCalendarIds, folders, habits, filter, todayYmd, next7Ymd]);

  return (
    <section
      id="timeline-section"
      aria-label="Daily Timeline"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily Timeline
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Scheduled events and dated tasks
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-[#111318] rounded-lg border border-slate-200/60 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => setFilter('today')}
              className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'today'
                  ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setFilter('upcoming')}
              className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === 'upcoming'
                  ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Next 7 Days
            </button>
          </div>
        </div>
      </div>

      {groupedDays.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {filter === 'today' ? 'Nothing scheduled today' : 'No upcoming items'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
          {groupedDays.map(([dayYmd, dayEntries]) => (
            <div key={dayYmd}>
              <div className="px-5 sm:px-6 py-2.5 bg-slate-50/70 dark:bg-[#1D212B]/65 text-xs font-medium text-slate-500 dark:text-slate-400">
                {formatDayHeadingFromYmd(dayYmd)}
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {dayEntries.map((entry) => {
                  if (entry.kind === 'event') {
                    const { event } = entry;
                    const focusId = `calendar-event:${event.id}`;
                    const isFocused = activeFocusId === focusId;

                    return (
                      <li
                        key={`ev-${event.calendarId}-${event.id}`}
                        className={`min-h-[52px] px-5 sm:px-6 py-3 flex items-center justify-between gap-3 transition-colors ${
                          isFocused
                            ? 'bg-blue-50/75 dark:bg-blue-500/10'
                            : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.025]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onEditEvent(event)}
                          className="flex items-start gap-3 min-w-0 flex-1 text-left py-0.5"
                        >
                          <div className="p-2 rounded-lg shrink-0 bg-blue-50 dark:bg-blue-500/12 text-blue-600 dark:text-blue-400">
                            <Calendar className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                {event.summary}
                              </span>
                              {isFocused && isTimerRunning && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono tabular-nums leading-none">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  {formatHMS(liveTimerSeconds)}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              <span>
                                {event.isAllDay
                                  ? 'All day'
                                  : `${formatTimeShort(event.start)} – ${formatTimeShort(
                                      event.end,
                                    )}`}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{event.calendarName}</span>
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPinCountdown(event)}
                            title="Pin as Countdown"
                            aria-label={`Pin ${event.summary} as countdown`}
                            className="p-2 rounded-lg border border-slate-200 dark:border-white/[0.08] text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-400/50 transition-colors"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onStartFocusItem({
                                id: focusId,
                                title: event.summary,
                                projectLabel: event.calendarName,
                                source: 'calendar-event',
                                calendarEventId: event.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/12 text-blue-700 dark:text-blue-300 text-xs font-medium hover:bg-blue-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
                          >
                            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                            <span>Start</span>
                          </button>
                        </div>
                      </li>
                    );
                  }

                  if (entry.kind === 'habit') {
                    const { habit, dayYmd: hYmd } = entry;
                    const dayInfo = getHabitDayStatus(habit, hYmd);
                    const streaks = getHabitStreaks(habit);
                    const colorHex = getHabitColorHex(habit.accent);
                    const isMeasurable =
                      habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
                    const slots = !isMeasurable && habit.routineSlots ? habit.routineSlots : [];
                    const hasMultiSlots = slots.length > 1;
                    const doneClock =
                      dayInfo.status !== 'none' && dayInfo.entry?.completedAt
                        ? formatTimeShort(dayInfo.entry.completedAt)
                        : null;

                    return (
                      <li
                        key={`habit-${habit.id}-${hYmd}`}
                        className="px-5 sm:px-6 py-3 space-y-2 hover:bg-slate-50/70 dark:hover:bg-white/[0.025] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleHabitDate?.(habit.id, hYmd)}
                            className="flex items-start gap-3 min-w-0 flex-1 text-left py-0.5"
                          >
                            <div className="mt-0.5 shrink-0">
                              <HabitCircleGlyph
                                status={dayInfo.status}
                                accent={habit.accent}
                                ratio={dayInfo.ratio}
                                size={18}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <HabitIconGlyph
                                  name={habit.icon}
                                  className="w-3.5 h-3.5 shrink-0"
                                  style={{ color: colorHex }}
                                />
                                <span
                                  className={`text-sm font-medium truncate ${
                                    dayInfo.status === 'complete'
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {habit.title}
                                </span>
                                {dayInfo.status === 'partial' && (
                                  <span
                                    style={{
                                      color: colorHex,
                                      borderColor: `${colorHex}55`,
                                      backgroundColor: `${colorHex}15`,
                                    }}
                                    className="px-1.5 py-0.5 rounded border text-[10px] font-mono tabular-nums font-semibold"
                                  >
                                    {dayInfo.value}/{dayInfo.target}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                <span>
                                  {habit.scheduledTime
                                    ? `Planned ${formatClockTime12h(habit.scheduledTime)}`
                                    : formatHabitScheduleLabel(habit)}
                                </span>
                                {isMeasurable && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {dayInfo.value}/{dayInfo.target} {habit.unit || ''}
                                    </span>
                                  </>
                                )}
                                {doneClock && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      Done {doneClock}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>

                          <span
                            className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums shrink-0 ${
                              streaks.isHot
                                ? 'text-amber-500 font-semibold'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            <Flame className={`w-3.5 h-3.5 ${streaks.isHot ? 'fill-current' : ''}`} />
                            {streaks.currentStreak}d
                          </span>
                        </div>

                        {hasMultiSlots && onToggleHabitSlot && (
                          <div className="pl-7 flex flex-wrap items-center gap-1.5">
                            {slots.map((slot) => {
                              const done = dayInfo.completedSlotIds.includes(slot.id);
                              const slotStreak = getHabitSlotStreaks(habit, slot.id);
                              const slotDoneAt = done
                                ? getHabitSlotCompletedAt(habit, hYmd, slot.id)
                                : undefined;
                              return (
                                <button
                                  key={`tl-slot-${habit.id}-${slot.id}`}
                                  type="button"
                                  onClick={() => onToggleHabitSlot(habit.id, hYmd, slot.id)}
                                  style={
                                    done
                                      ? {
                                          backgroundColor: `${colorHex}1F`,
                                          borderColor: `${colorHex}70`,
                                          color: colorHex,
                                        }
                                      : undefined
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                                    done
                                      ? ''
                                      : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                                  }`}
                                >
                                  <Check className={`w-3 h-3 ${done ? 'opacity-100' : 'opacity-30'}`} />
                                  <span>{slot.label}</span>
                                  {slot.scheduledTime && (
                                    <span className="font-mono text-[10px] opacity-75">
                                      {formatClockTime12h(slot.scheduledTime)}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-0.5 font-mono text-[10px] ${
                                      slotStreak.isHot ? 'text-amber-500 font-semibold' : 'opacity-70'
                                    }`}
                                  >
                                    {slotStreak.isHot && <Flame className="w-2.5 h-2.5 fill-current" />}
                                    {slotStreak.currentStreak}d
                                  </span>
                                  {slotDoneAt && (
                                    <span className="font-mono text-[10px] opacity-80">
                                      · {formatTimeShort(slotDoneAt)}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  }

                  const { task, folderTitle } = entry;
                  const focusId = `${task.source}:${task.id}`;
                  const isFocused = activeFocusId === focusId;
                  const isSubtask = Boolean(task.parentId);

                  return (
                    <li key={`task-${task.id}`}>
                      <button
                        type="button"
                        onClick={() =>
                          onStartFocusItem({
                            id: focusId,
                            title: task.title,
                            projectLabel: folderTitle,
                            source: isSubtask
                              ? 'google-subtask'
                              : task.source === 'google'
                                ? 'google-task'
                                : 'custom-task',
                            priority: task.priority,
                            googleTaskListId: task.source === 'google' ? task.listId : undefined,
                            googleTaskId: task.source === 'google' ? task.id : undefined,
                          })
                        }
                        className={`group w-full min-h-[52px] px-5 sm:px-6 py-3 flex items-center justify-between gap-4 text-left transition-colors ${
                          isFocused
                            ? 'bg-blue-50/75 dark:bg-blue-500/10'
                            : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.025]'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`p-2 rounded-lg shrink-0 ${
                              isSubtask
                                ? 'bg-teal-50 dark:bg-teal-500/12 text-teal-600 dark:text-teal-400'
                                : 'bg-blue-50 dark:bg-blue-500/12 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            <CheckSquare className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                {task.title}
                              </span>
                              <PriorityBadge priority={task.priority} compact />
                              {isFocused && isTimerRunning && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono tabular-nums leading-none">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  {formatHMS(liveTimerSeconds)}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span>{isSubtask ? 'Subtask' : 'Task'}</span>
                              {task.plannedTime && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {formatClockTime12h(task.plannedTime)}
                                    {task.plannedDurationMin ? ` (${task.plannedDurationMin}m)` : ''}
                                  </span>
                                </>
                              )}
                              {!task.plannedTime && task.plannedDurationMin && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">{task.plannedDurationMin}m planned</span>
                                </>
                              )}
                              {task.workflowStatus === 'In Progress' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-blue-500 dark:text-blue-400 font-medium">In Progress</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{folderTitle}</span>
                            </div>
                          </div>
                        </div>

                        <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/12 text-blue-700 dark:text-blue-300 text-xs font-medium group-hover:bg-blue-600 group-hover:text-white transition-colors whitespace-nowrap shrink-0">
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>Start</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
