import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Hourglass,
  Pin,
  PinOff,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  CountdownAccent,
  EventCountdown,
  FocusItem,
  ProjectFolder,
  ProjectTask,
  UpcomingCalendarEvent,
} from '../types';
import {
  formatLocalDateTime,
  formatManilaOffsetIso,
  getCountdownParts,
  getManilaParts,
  makeManilaDate,
  parseManilaLocalInput,
  toLocalDateTimeInputValue,
  useEscapeKey,
} from '../utils/time';

const ACCENT_STYLES: Record<
  CountdownAccent,
  {
    label: string;
    dot: string;
    timeText: string;
  }
> = {
  rose: {
    label: 'Rose',
    dot: 'bg-rose-500',
    timeText: 'text-rose-600 dark:text-rose-400',
  },
  amber: {
    label: 'Amber',
    dot: 'bg-amber-500',
    timeText: 'text-amber-600 dark:text-amber-400',
  },
  emerald: {
    label: 'Emerald',
    dot: 'bg-emerald-500',
    timeText: 'text-emerald-600 dark:text-emerald-400',
  },
  blue: {
    label: 'Blue',
    dot: 'bg-blue-500',
    timeText: 'text-blue-600 dark:text-blue-400',
  },
  indigo: {
    label: 'Indigo',
    dot: 'bg-indigo-500',
    timeText: 'text-indigo-600 dark:text-indigo-400',
  },
  violet: {
    label: 'Violet',
    dot: 'bg-violet-500',
    timeText: 'text-violet-600 dark:text-violet-400',
  },
};

interface LocalCalendarDef {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
}

interface EventCountdownsProps {
  countdowns: EventCountdown[];
  upcomingEvents: UpcomingCalendarEvent[];
  folders?: ProjectFolder[];
  writableCalendars: LocalCalendarDef[];
  variant?: 'dashboard' | 'full';
  onOpenFullTab?: () => void;
  onAddNewCountdown: (input: {
    title: string;
    targetIso: string;
    accent: CountdownAccent;
    saveToGoogleCalendar: boolean;
    calendarId?: string;
  }) => Promise<void>;
  onPinCalendarEvent: (event: UpcomingCalendarEvent, accent?: CountdownAccent) => void;
  onPinTask?: (
    task: ProjectTask,
    folderTitle: string,
    targetIso: string,
    accent?: CountdownAccent,
  ) => void;
  onUnpinCountdown: (id: string) => void;
  onReorderCountdown: (id: string, direction: 'left' | 'right') => void;
  onStartFocusFromCountdown: (item: FocusItem) => void;
}

function resolveDefaultTaskTargetIso(task: ProjectTask): string {
  const dateStr = task.plannedDate || task.due;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-').map(Number);
    let hour = 9;
    let minute = 0;
    if (task.plannedTime && /^\d{2}:\d{2}/.test(task.plannedTime)) {
      const [h, m] = task.plannedTime.split(':').map(Number);
      if (Number.isFinite(h) && Number.isFinite(m)) {
        hour = h;
        minute = m;
      }
    }
    return formatManilaOffsetIso(makeManilaDate(year, month, day, hour, minute, 0));
  }
  const fallback = new Date(Date.now() + 60 * 60 * 1000);
  fallback.setSeconds(0, 0);
  return formatManilaOffsetIso(fallback);
}

export const EventCountdowns: React.FC<EventCountdownsProps> = ({
  countdowns,
  upcomingEvents,
  folders = [],
  writableCalendars: _writableCalendars,
  variant = 'dashboard',
  onOpenFullTab,
  onAddNewCountdown,
  onPinCalendarEvent,
  onPinTask,
  onUnpinCountdown,
  onReorderCountdown,
  onStartFocusFromCountdown,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'pick_task' | 'pick'>('create');

  const [title, setTitle] = useState('');
  const [targetLocal, setTargetLocal] = useState(() => {
    const p = getManilaParts(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    return toLocalDateTimeInputValue(makeManilaDate(p.year, p.month, p.day, 9, 0, 0));
  });
  const [accent, setAccent] = useState<CountdownAccent>('indigo');
  const [saveToCalendar, setSaveToCalendar] = useState(false);
  const [targetCalendarId, setTargetCalendarId] = useState('primary');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [taskCustomTargetLocal, setTaskCustomTargetLocal] = useState('');

  useEscapeKey(isModalOpen, () => setIsModalOpen(false));

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const pinnedEventIds = useMemo(
    () => new Set(countdowns.map((c) => c.calendarEventId).filter(Boolean)),
    [countdowns],
  );

  const pinnedTaskIds = useMemo(
    () => new Set(countdowns.map((c) => c.taskId).filter(Boolean)),
    [countdowns],
  );

  const filteredTasks = useMemo(() => {
    const q = taskSearchQuery.trim().toLowerCase();
    const list: Array<{ task: ProjectTask; folderTitle: string }> = [];
    for (const folder of folders) {
      for (const task of folder.tasks) {
        if (task.deletedAt || task.status === 'completed') continue;
        if (q) {
          const hay = [
            task.title,
            folder.title,
            task.category || '',
            ...(task.tags || []),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ task, folderTitle: folder.title });
      }
    }
    return list;
  }, [folders, taskSearchQuery]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return upcomingEvents.filter((ev) => {
      if (!q) return true;
      return (
        ev.summary.toLowerCase().includes(q) ||
        ev.calendarName.toLowerCase().includes(q)
      );
    });
  }, [upcomingEvents, searchQuery]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetLocal) return;
    const targetDate = parseManilaLocalInput(targetLocal);
    if (Number.isNaN(targetDate.getTime())) return;

    setIsSubmitting(true);
    try {
      await onAddNewCountdown({
        title: title.trim(),
        targetIso: formatManilaOffsetIso(targetDate),
        accent,
        saveToGoogleCalendar: saveToCalendar,
        calendarId: targetCalendarId,
      });
      setTitle('');
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Event Countdowns"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Hourglass className="w-4 h-4 text-blue-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {variant === 'full' ? 'All Event Countdowns' : 'Event Countdowns'}
          </h2>
          {countdowns.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              · {countdowns.length} pinned
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {variant === 'dashboard' && onOpenFullTab && (
            <button
              type="button"
              onClick={onOpenFullTab}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
            >
              Manage All
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setModalMode('create');
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Countdown</span>
          </button>
        </div>
      </div>

      {countdowns.length === 0 ? (
        <div className="px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No pinned countdowns yet.
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onPinTask && (
              <button
                type="button"
                onClick={() => {
                  setModalMode('pick_task');
                  setIsModalOpen(true);
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-blue-500/35 bg-blue-500/10 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors whitespace-nowrap shrink-0"
              >
                Pin Task
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setModalMode('pick');
                setIsModalOpen(true);
              }}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
            >
              Pin Event
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {countdowns.map((item, idx) => {
            const parts = getCountdownParts(item.targetIso, nowMs);
            const style = ACCENT_STYLES[item.accent] || ACCENT_STYLES.indigo;

            return (
              <div
                key={item.id}
                className="group rounded-xl border border-slate-200/80 dark:border-white/[0.07] p-4 bg-slate-50/70 dark:bg-[#13161D] flex flex-col justify-between gap-3.5 transition-colors hover:border-slate-300 dark:hover:border-white/[0.12]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`}
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {formatLocalDateTime(item.targetIso)}
                      {item.taskId
                        ? ` · Task${item.folderName ? ` · ${item.folderName}` : ''}`
                        : item.calendarName
                          ? ` · ${item.calendarName}`
                          : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onReorderCountdown(item.id, 'left')}
                      disabled={idx === 0}
                      title="Move left"
                      aria-label={`Move ${item.title} left`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] disabled:opacity-25"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onReorderCountdown(item.id, 'right')}
                      disabled={idx === countdowns.length - 1}
                      title="Move right"
                      aria-label={`Move ${item.title} right`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] disabled:opacity-25"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUnpinCountdown(item.id)}
                      title="Unpin countdown"
                      aria-label={`Unpin ${item.title}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    >
                      <PinOff className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2 pt-1">
                  {parts.isCompleted ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Completed</span>
                    </span>
                  ) : (
                    <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                      <div>
                        <span className={`text-2xl font-bold ${style.timeText}`}>
                          {parts.days}
                        </span>
                        <span className="ml-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          d
                        </span>
                      </div>
                      <div>
                        <span className={`text-2xl font-bold ${style.timeText}`}>
                          {String(parts.hours).padStart(2, '0')}
                        </span>
                        <span className="ml-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          h
                        </span>
                      </div>
                      <div>
                        <span className={`text-2xl font-bold ${style.timeText}`}>
                          {String(parts.minutes).padStart(2, '0')}
                        </span>
                        <span className="ml-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          m
                        </span>
                      </div>
                      <div>
                        <span className={`text-2xl font-bold ${style.timeText}`}>
                          {String(parts.seconds).padStart(2, '0')}
                        </span>
                        <span className="ml-0.5 text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                          s
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onStartFocusFromCountdown(
                        item.taskId
                          ? {
                              id: item.taskId,
                              title: item.title,
                              projectLabel: item.folderName || 'Task Countdown',
                              source: 'local-task',
                              priority: item.priority,
                              category: item.category,
                              tags: item.tags,
                              plannedDurationMin: item.plannedDurationMin,
                            }
                          : {
                              id: `countdown:${item.id}`,
                              title: item.title,
                              projectLabel: item.calendarName || 'Milestone Countdown',
                              source: 'countdown',
                              calendarEventId: item.calendarEventId,
                            },
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    <span>Focus</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Pin Countdown Modal */}
      {isModalOpen && (
        <div
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="countdown-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-lg w-full overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
              <h3
                id="countdown-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Pin Event Countdown
              </h3>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsModalOpen(false);
                }}
                aria-label="Close countdown modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 pt-4">
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100/80 dark:bg-[#111318] rounded-lg border border-slate-200/60 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setModalMode('create')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    modalMode === 'create'
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  New Event
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('pick_task')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    modalMode === 'pick_task'
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Pick Task
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('pick')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    modalMode === 'pick'
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Pick Event
                </button>
              </div>
            </div>

            {modalMode === 'create' ? (
              <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
                <div>
                  <label
                    htmlFor="countdown-title"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Event Title
                  </label>
                  <input
                    id="countdown-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Exam, Launch, Milestone..."
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="countdown-datetime"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Target Date & Time
                  </label>
                  <input
                    id="countdown-datetime"
                    type="datetime-local"
                    required
                    value={targetLocal}
                    onChange={(e) => setTargetLocal(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Accent Color
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(ACCENT_STYLES) as CountdownAccent[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAccent(key)}
                        className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          accent === key
                            ? 'border-blue-500/60 bg-blue-50 dark:bg-blue-500/12 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${ACCENT_STYLES[key].dot}`} />
                        <span>{ACCENT_STYLES[key].label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-1 space-y-2.5 rounded-lg border border-slate-200/80 dark:border-white/[0.07] p-3.5 bg-slate-50/70 dark:bg-[#13161D]">
                  <label className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveToCalendar}
                      onChange={(e) => setSaveToCalendar(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs font-medium">
                      Also add this milestone to local Calendar
                    </span>
                  </label>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!title.trim() || isSubmitting}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50"
                  >
                    {isSubmitting ? 'Pinning...' : 'Pin Countdown'}
                  </button>
                </div>
              </form>
            ) : modalMode === 'pick_task' ? (
              <div className="p-6 space-y-4">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={taskSearchQuery}
                    onChange={(e) => setTaskSearchQuery(e.target.value)}
                    placeholder="Search open tasks by name, folder, or category..."
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="task-countdown-override"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Custom target date &amp; time (optional)
                    </label>
                    <input
                      id="task-countdown-override"
                      type="datetime-local"
                      value={taskCustomTargetLocal}
                      onChange={(e) => setTaskCustomTargetLocal(e.target.value)}
                      className="w-full min-h-[36px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(ACCENT_STYLES) as CountdownAccent[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAccent(key)}
                        title={ACCENT_STYLES[key].label}
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors ${
                          accent === key
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/15'
                            : 'border-slate-200 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-full ${ACCENT_STYLES[key].dot}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Leave target time blank to use each task&apos;s planned schedule or due date (or 1 hour from now).
                </p>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] rounded-lg">
                  {filteredTasks.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      No matching open tasks found.
                    </div>
                  ) : (
                    filteredTasks.map(({ task, folderTitle }) => {
                      const alreadyPinned = pinnedTaskIds.has(task.id);
                      const targetIso = taskCustomTargetLocal
                        ? (() => {
                            const d = parseManilaLocalInput(taskCustomTargetLocal);
                            return Number.isNaN(d.getTime())
                              ? resolveDefaultTaskTargetIso(task)
                              : formatManilaOffsetIso(d);
                          })()
                        : resolveDefaultTaskTargetIso(task);
                      return (
                        <div
                          key={task.id}
                          className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {task.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                              {folderTitle}
                              {task.plannedDate
                                ? ` · Planned ${task.plannedDate}${task.plannedTime ? ` ${task.plannedTime}` : ''}`
                                : task.due
                                  ? ` · Due ${task.due}`
                                  : ' · Starts in 1h'}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={alreadyPinned || !onPinTask}
                            onClick={() => {
                              onPinTask?.(task, folderTitle, targetIso, accent);
                              setTaskCustomTargetLocal('');
                              setIsModalOpen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                              alreadyPinned
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-blue-600 hover:bg-blue-500 text-white'
                            }`}
                          >
                            <Pin className="w-3 h-3" aria-hidden="true" />
                            <span>{alreadyPinned ? 'Pinned' : 'Pin as Countdown'}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search upcoming local calendar events..."
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] rounded-lg">
                  {filteredEvents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      No matching local events found.
                    </div>
                  ) : (
                    filteredEvents.map((ev) => {
                      const alreadyPinned = pinnedEventIds.has(ev.id);
                      return (
                        <div
                          key={`${ev.calendarId}-${ev.id}`}
                          className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {ev.summary}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {formatLocalDateTime(ev.start)} · {ev.calendarName}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={alreadyPinned}
                            onClick={() => {
                              onPinCalendarEvent(ev, accent);
                              setIsModalOpen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                              alreadyPinned
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-blue-600 hover:bg-blue-500 text-white'
                            }`}
                          >
                            <Pin className="w-3 h-3" aria-hidden="true" />
                            <span>{alreadyPinned ? 'Pinned' : 'Pin as Countdown'}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
