import React, { useEffect, useState } from 'react';
import { Calendar, Pin, Play, Trash2, X } from 'lucide-react';
import {
  PriorityLevel,
  ProjectFolder,
  UpcomingCalendarEvent,
} from '../types';
import {
  formatManilaOffsetIso,
  getManilaParts,
  makeManilaDate,
  parseManilaLocalInput,
  toLocalDateTimeInputValue,
  toLocalYmd,
  useEscapeKey,
} from '../utils/time';
import { ConfirmModal } from './ConfirmModal';

interface LocalCalendarDef {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
}

interface CalendarEventModalProps {
  isOpen: boolean;
  editingEvent: UpcomingCalendarEvent | null;
  initialSlotStart?: Date | null;
  writableCalendars: LocalCalendarDef[];
  folders: ProjectFolder[];
  onClose: () => void;
  onSaveEvent: (input: {
    existingEvent?: UpcomingCalendarEvent;
    calendarId: string;
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    isAllDay: boolean;
  }) => Promise<void>;
  onDeleteEvent: (event: UpcomingCalendarEvent) => Promise<void>;
  onCreateTaskFromSlot: (
    folderId: string,
    input: {
      title: string;
      priority: PriorityLevel;
      plannedDate?: string;
      plannedTime?: string;
      plannedDurationMin?: number;
      due?: string;
    },
  ) => Promise<void>;
  onStartFocusFromEvent: (event: UpcomingCalendarEvent) => void;
  onPinEventAsCountdown: (event: UpcomingCalendarEvent) => void;
}

export const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
  isOpen,
  editingEvent,
  initialSlotStart,
  writableCalendars,
  folders,
  onClose,
  onSaveEvent,
  onDeleteEvent,
  onCreateTaskFromSlot,
  onStartFocusFromEvent,
  onPinEventAsCountdown,
}) => {
  const [createTab, setCreateTab] = useState<'event' | 'task'>('event');

  // Event fields
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [calendarId, setCalendarId] = useState('primary');
  const [isAllDay, setIsAllDay] = useState(false);
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');
  const [startDateOnly, setStartDateOnly] = useState('');
  const [endDateOnly, setEndDateOnly] = useState('');

  // Task creation fields (when creating a task from a slot)
  const [taskTitle, setTaskTitle] = useState('');
  const [taskFolderId, setTaskFolderId] = useState('');
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('none');
  const [taskPlannedDate, setTaskPlannedDate] = useState('');
  const [taskPlannedTime, setTaskPlannedTime] = useState('');
  const [taskPlannedDuration, setTaskPlannedDuration] = useState('60');
  const [taskDue, setTaskDue] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEscapeKey(isOpen && !showDeleteConfirm, onClose);

  useEffect(() => {
    if (!isOpen) return;

    if (editingEvent) {
      setCreateTab('event');
      setSummary(editingEvent.summary);
      setDescription(editingEvent.description || '');
      setCalendarId(editingEvent.calendarId);
      setIsAllDay(editingEvent.isAllDay);
      if (editingEvent.isAllDay) {
        setStartDateOnly(editingEvent.start.slice(0, 10));
        setEndDateOnly(editingEvent.end.slice(0, 10));
      } else {
        setStartLocal(toLocalDateTimeInputValue(editingEvent.start));
        setEndLocal(toLocalDateTimeInputValue(editingEvent.end));
      }
      return;
    }

    const baseStart = initialSlotStart
      ? new Date(initialSlotStart)
      : (() => {
          const p = getManilaParts(new Date());
          return makeManilaDate(p.year, p.month, p.day, p.hour + 1, 0, 0);
        })();
    const baseEnd = new Date(baseStart.getTime() + 60 * 60 * 1000);

    setCreateTab('event');
    setSummary('');
    setDescription('');
    setCalendarId(
      writableCalendars.find((c) => c.primary)?.id || writableCalendars[0]?.id || 'primary',
    );
    setIsAllDay(false);
    setStartLocal(toLocalDateTimeInputValue(baseStart));
    setEndLocal(toLocalDateTimeInputValue(baseEnd));
    setStartDateOnly(toLocalYmd(baseStart));
    setEndDateOnly(toLocalYmd(baseStart));

    setTaskTitle('');
    setTaskFolderId(folders[0]?.id || '');
    setTaskPriority('none');
    const slotParts = getManilaParts(baseStart);
    setTaskPlannedDate(toLocalYmd(baseStart));
    setTaskPlannedTime(
      `${String(slotParts.hour).padStart(2, '0')}:${String(slotParts.minute).padStart(2, '0')}`,
    );
    setTaskPlannedDuration('60');
    setTaskDue('');
  }, [isOpen, editingEvent, initialSlotStart, writableCalendars, folders]);

  if (!isOpen) return null;

  const isReadOnlyEvent = Boolean(editingEvent && editingEvent.canEdit === false);

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || isReadOnlyEvent) return;

    let startIso = '';
    let endIso = '';
    if (isAllDay) {
      if (!startDateOnly) return;
      startIso = startDateOnly;
      endIso = endDateOnly || startDateOnly;
    } else {
      const s = parseManilaLocalInput(startLocal);
      const en = parseManilaLocalInput(endLocal);
      if (Number.isNaN(s.getTime()) || Number.isNaN(en.getTime())) return;
      const safeEnd = en.getTime() <= s.getTime() ? new Date(s.getTime() + 30 * 60000) : en;
      startIso = formatManilaOffsetIso(s);
      endIso = formatManilaOffsetIso(safeEnd);
    }

    setIsSaving(true);
    try {
      await onSaveEvent({
        existingEvent: editingEvent || undefined,
        calendarId,
        summary: summary.trim(),
        description: description.trim(),
        startIso,
        endIso,
        isAllDay,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskFolderId) return;
    setIsSaving(true);
    try {
      const parsedMin = taskPlannedDuration.trim()
        ? Math.max(1, Number(taskPlannedDuration) || 0)
        : undefined;
      await onCreateTaskFromSlot(taskFolderId, {
        title: taskTitle.trim(),
        priority: taskPriority,
        plannedDate: taskPlannedDate || undefined,
        plannedTime: taskPlannedTime || undefined,
        plannedDurationMin: parsedMin,
        due: taskDue || undefined,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingEvent) return;
    setIsDeleting(true);
    try {
      await onDeleteEvent(editingEvent);
      setShowDeleteConfirm(false);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cal-event-modal-title"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-lg w-full overflow-hidden shadow-2xl"
        >
          <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-500" aria-hidden="true" />
              <h3
                id="cal-event-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {editingEvent ? 'Calendar Event' : 'Create From Time Slot'}
              </h3>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Close modal"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick action bar when inspecting an existing event */}
          {editingEvent && (
            <div className="px-6 py-3 bg-slate-50/70 dark:bg-[#13161D] border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                {editingEvent.calendarColor && (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: editingEvent.calendarColor }}
                  />
                )}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {editingEvent.calendarName}
                </span>
                {isReadOnlyEvent && <span>· Read-only</span>}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onPinEventAsCountdown(editingEvent);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111318] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  <Pin className="w-3 h-3" />
                  <span>Pin Countdown</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onStartFocusFromEvent(editingEvent);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Start Focus</span>
                </button>
              </div>
            </div>
          )}

          {/* Switcher between Event and Task when creating from a slot */}
          {!editingEvent && folders.length > 0 && (
            <div className="px-6 pt-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#111318] rounded-lg">
                <button
                  type="button"
                  onClick={() => setCreateTab('event')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    createTab === 'event'
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Calendar Event
                </button>
                <button
                  type="button"
                  onClick={() => setCreateTab('task')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    createTab === 'task'
                      ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Task With Due Date
                </button>
              </div>
            </div>
          )}

          {createTab === 'event' ? (
            <form onSubmit={handleSubmitEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  required
                  disabled={isReadOnlyEvent}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Meeting, study block, deadline..."
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:border-blue-500"
                />
              </div>

              {!editingEvent && writableCalendars.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Calendar
                  </label>
                  <select
                    value={calendarId}
                    onChange={(e) => setCalendarId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {writableCalendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.primary ? `${c.summary} (Primary)` : c.summary}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={isReadOnlyEvent}
                  checked={isAllDay}
                  onChange={(e) => setIsAllDay(e.target.checked)}
                  className="rounded border-slate-300 dark:border-white/20 text-blue-600"
                />
                <span>All-day event</span>
              </label>

              {isAllDay ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      disabled={isReadOnlyEvent}
                      value={startDateOnly}
                      onChange={(e) => setStartDateOnly(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      disabled={isReadOnlyEvent}
                      value={endDateOnly}
                      onChange={(e) => setEndDateOnly(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Start Time
                    </label>
                    <input
                      type="datetime-local"
                      disabled={isReadOnlyEvent}
                      value={startLocal}
                      onChange={(e) => setStartLocal(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      End Time
                    </label>
                    <input
                      type="datetime-local"
                      disabled={isReadOnlyEvent}
                      value={endLocal}
                      onChange={(e) => setEndLocal(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Notes / Description
                </label>
                <textarea
                  rows={3}
                  disabled={isReadOnlyEvent}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                {editingEvent && !isReadOnlyEvent ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Event</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.09] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    Close
                  </button>
                  {!isReadOnlyEvent && (
                    <button
                      type="submit"
                      disabled={!summary.trim() || isSaving}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 transition-colors"
                    >
                      {isSaving
                        ? 'Saving...'
                        : editingEvent
                          ? 'Save Event'
                          : 'Create Event'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitTask} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Task Name
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="What needs to get done?"
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project Folder
                  </label>
                  <select
                    value={taskFolderId}
                    onChange={(e) => setTaskFolderId(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 py-2 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                    className="w-full min-h-[40px] px-2.5 py-2 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="none">None (Gray)</option>
                    <option value="high">High (Red)</option>
                    <option value="medium">Medium (Amber)</option>
                    <option value="low">Low (Blue)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/60 dark:bg-[#111318]/70 p-3 space-y-2.5">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Planned Schedule (when you&apos;ll do it)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Planned Date
                    </label>
                    <input
                      type="date"
                      value={taskPlannedDate}
                      onChange={(e) => setTaskPlannedDate(e.target.value)}
                      className="w-full min-h-[38px] px-2 py-1.5 text-xs bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Planned Time
                    </label>
                    <input
                      type="time"
                      value={taskPlannedTime}
                      onChange={(e) => setTaskPlannedTime(e.target.value)}
                      className="w-full min-h-[38px] px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Duration (min)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={taskPlannedDuration}
                      onChange={(e) => setTaskPlannedDuration(e.target.value)}
                      placeholder="60"
                      className="w-full min-h-[38px] px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Due Date / Deadline <span className="text-slate-400 font-normal">(optional, separate from planned date)</span>
                </label>
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 py-2 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.09] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!taskTitle.trim() || isSaving}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 transition-colors"
                >
                  {isSaving ? 'Adding...' : 'Create Task'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showDeleteConfirm}
        title={`Delete "${editingEvent?.summary}"?`}
        description="This will permanently delete this event from your local calendar."
        confirmLabel="Delete Event"
        variant="danger"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
};
