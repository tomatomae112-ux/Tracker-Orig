import React, { useState } from 'react';
import { Calendar, Check, Play } from 'lucide-react';
import {
  FocusItem,
  PriorityLevel,
  ProjectTask,
  UpcomingCalendarEvent,
} from '../types';
import {
  formatClockTime12h,
  formatDueYmd,
  formatTimeShort,
  getLocalOffsetYmd,
  getLocalTodayYmd,
  getYmdFromIso,
} from '../utils/time';

interface TaskTimelineViewProps {
  tasks: Array<{ task: ProjectTask; projectTitle: string }>;
  events: UpcomingCalendarEvent[];
  hiddenCalendarIds: Record<string, boolean>;
  activeFocusId: string | null;
  onRescheduleTask: (task: ProjectTask, newDueYmd?: string) => Promise<void>;
  onToggleComplete: (task: ProjectTask) => Promise<void>;
  onSelectFocusItem: (item: FocusItem, autoStart?: boolean) => void;
  onEditTask: (task: ProjectTask) => void;
}

const CHECKBOX_RING: Record<PriorityLevel, string> = {
  high: 'border-rose-500',
  medium: 'border-amber-500',
  low: 'border-blue-500',
  none: 'border-slate-400 dark:border-slate-600',
};

export const TaskTimelineView: React.FC<TaskTimelineViewProps> = ({
  tasks,
  events,
  hiddenCalendarIds,
  activeFocusId,
  onRescheduleTask,
  onToggleComplete,
  onSelectFocusItem,
  onEditTask,
}) => {
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);

  const todayYmd = getLocalTodayYmd();
  const tomorrowYmd = getLocalOffsetYmd(1);
  const nextWeekYmd = getLocalOffsetYmd(7);

  const openTasks = tasks.filter(
    ({ task }) => !task.parentId && task.status === 'needsAction' && !task.deletedAt,
  );
  const visibleEvents = events.filter((ev) => !hiddenCalendarIds[ev.calendarId]);

  const getTaskScheduleDate = (task: ProjectTask) => task.plannedDate || task.due;

  const sections: Array<{
    key: string;
    label: string;
    dropDueYmd?: string;
    accent: string;
    items: Array<{ task: ProjectTask; projectTitle: string }>;
    dayEvents: UpcomingCalendarEvent[];
  }> = [
    {
      key: 'overdue',
      label: 'Overdue',
      dropDueYmd: todayYmd,
      accent: 'text-rose-500 dark:text-rose-400',
      items: openTasks.filter(({ task }) => {
        const d = getTaskScheduleDate(task);
        return Boolean(d && d < todayYmd);
      }),
      dayEvents: [],
    },
    {
      key: 'today',
      label: 'Today',
      dropDueYmd: todayYmd,
      accent: 'text-blue-500 dark:text-blue-400',
      items: openTasks.filter(({ task }) => getTaskScheduleDate(task) === todayYmd),
      dayEvents: visibleEvents.filter((ev) => getYmdFromIso(ev.start) === todayYmd),
    },
    {
      key: 'tomorrow',
      label: 'Tomorrow',
      dropDueYmd: tomorrowYmd,
      accent: 'text-amber-500 dark:text-amber-400',
      items: openTasks.filter(({ task }) => getTaskScheduleDate(task) === tomorrowYmd),
      dayEvents: visibleEvents.filter((ev) => getYmdFromIso(ev.start) === tomorrowYmd),
    },
    {
      key: 'next7',
      label: 'Later This Week (Days 2–7)',
      dropDueYmd: getLocalOffsetYmd(3),
      accent: 'text-indigo-500 dark:text-indigo-400',
      items: openTasks.filter(({ task }) => {
        const d = getTaskScheduleDate(task);
        return Boolean(d && d > tomorrowYmd && d <= nextWeekYmd);
      }),
      dayEvents: visibleEvents.filter((ev) => {
        const y = getYmdFromIso(ev.start);
        return Boolean(y && y > tomorrowYmd && y <= nextWeekYmd);
      }),
    },
    {
      key: 'later',
      label: 'Later',
      dropDueYmd: getLocalOffsetYmd(14),
      accent: 'text-slate-500 dark:text-slate-300',
      items: openTasks.filter(({ task }) => {
        const d = getTaskScheduleDate(task);
        return Boolean(d && d > nextWeekYmd);
      }),
      dayEvents: [],
    },
    {
      key: 'nodate',
      label: 'Unscheduled',
      dropDueYmd: undefined,
      accent: 'text-slate-400 dark:text-slate-500',
      items: openTasks.filter(({ task }) => !getTaskScheduleDate(task)),
      dayEvents: [],
    },
  ];

  const handleDrop = async (e: React.DragEvent, targetYmd?: string) => {
    e.preventDefault();
    setDragTargetKey(null);
    try {
      const raw = e.dataTransfer.getData('application/cadence-task');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id: string };
      const found = openTasks.find((item) => item.task.id === parsed.id);
      if (found) {
        await onRescheduleTask(found.task, targetYmd);
      }
    } catch {
      // ignore invalid drag
    }
  };

  return (
    <div className="space-y-4">
      {sections.map((sec) => {
        const isOver = dragTargetKey === sec.key;
        return (
          <div
            key={sec.key}
            onDragOver={(e) => {
              e.preventDefault();
              setDragTargetKey(sec.key);
            }}
            onDragLeave={() => setDragTargetKey(null)}
            onDrop={(e) => handleDrop(e, sec.dropDueYmd)}
            className={`rounded-xl border p-4 bg-white dark:bg-[#171A21] transition-colors ${
              isOver
                ? 'border-blue-500 bg-blue-500/5'
                : 'border-slate-200/80 dark:border-white/[0.07]'
            }`}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/80 dark:border-white/[0.07]">
              <h3 className={`text-xs font-semibold ${sec.accent}`}>{sec.label}</h3>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {sec.items.length + sec.dayEvents.length}
              </span>
            </div>

            {sec.items.length === 0 && sec.dayEvents.length === 0 ? (
              <p className="py-3.5 text-xs text-slate-400 dark:text-slate-500">
                No tasks or events
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {sec.dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-lg border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#13161D] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Calendar
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: ev.calendarColor || '#6366f1' }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {ev.summary}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {ev.isAllDay ? 'All day' : `${formatTimeShort(ev.start)} – ${formatTimeShort(ev.end)}`}
                          {' · '}
                          {ev.calendarName}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectFocusItem(
                          {
                            id: `calendar-event:${ev.id}`,
                            title: ev.summary,
                            projectLabel: ev.calendarName,
                            source: 'calendar-event',
                            calendarEventId: ev.id,
                          },
                          true,
                        )
                      }
                      className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Focus</span>
                    </button>
                  </div>
                ))}

                {sec.items.map(({ task, projectTitle }) => {
                  const isSelected = activeFocusId === `${task.source}:${task.id}`;
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/cadence-task',
                          JSON.stringify({ id: task.id, listId: task.listId }),
                        );
                      }}
                      className={`min-h-[48px] px-3 sm:px-3.5 py-2.5 rounded-lg border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 cursor-grab active:cursor-grabbing transition-colors ${
                        isSelected
                          ? 'border-blue-500/50 bg-blue-500/10'
                          : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#13161D] hover:border-slate-300 dark:hover:border-white/[0.12]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-[180px]">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task)}
                          aria-label={`Complete ${task.title}`}
                          className={`w-4 h-4 rounded-sm border-2 flex items-center justify-center shrink-0 ${CHECKBOX_RING[task.priority]}`}
                        >
                          {task.status === 'completed' && <Check className="w-2.5 h-2.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {projectTitle}
                            {task.plannedDate ? ` · Plan ${formatDueYmd(task.plannedDate)}` : ''}
                            {task.plannedTime ? ` ${formatClockTime12h(task.plannedTime)}` : ''}
                            {task.plannedDurationMin ? ` (${task.plannedDurationMin}m)` : ''}
                            {task.due && task.due !== task.plannedDate
                              ? ` · Due ${formatDueYmd(task.due)}`
                              : ''}
                          </p>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
                        <select
                          aria-label={`Reschedule ${task.title}`}
                          value={
                            sec.key === 'today' || sec.key === 'overdue'
                              ? 'today'
                              : sec.key === 'tomorrow'
                                ? 'tomorrow'
                                : sec.key === 'next7'
                                  ? 'next7'
                                  : sec.key === 'later'
                                    ? 'later'
                                    : 'nodate'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'today') onRescheduleTask(task, todayYmd);
                            else if (val === 'tomorrow') onRescheduleTask(task, tomorrowYmd);
                            else if (val === 'next7') onRescheduleTask(task, getLocalOffsetYmd(3));
                            else if (val === 'later') onRescheduleTask(task, getLocalOffsetYmd(14));
                            else onRescheduleTask(task, undefined);
                          }}
                          className="min-h-[30px] px-1.5 py-1 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-[11px] text-slate-600 dark:text-slate-300"
                        >
                          <option value="today">Today</option>
                          <option value="tomorrow">Tomorrow</option>
                          <option value="next7">This Week</option>
                          <option value="later">Later</option>
                          <option value="nodate">Unscheduled</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectFocusItem(
                              {
                                id: `${task.source}:${task.id}`,
                                title: task.title,
                                projectLabel: projectTitle,
                                source:
                                  task.source === 'google'
                                    ? 'google-task'
                                    : 'custom-task',
                                priority: task.priority,
                                category: task.category,
                                tags: task.tags,
                                plannedDurationMin: task.plannedDurationMin,
                                googleTaskListId:
                                  task.source === 'google' ? task.listId : undefined,
                                googleTaskId:
                                  task.source === 'google' ? task.id : undefined,
                              },
                              true,
                            )
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/15"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Focus</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
