import React, { useEffect, useState } from 'react';
import { CalendarClock, X } from 'lucide-react';
import {
  COMMON_PROCRASTINATION_TRIGGERS,
  PendingProcrastinationPrompt,
  ProcrastinationEntry,
} from '../types';
import {
  calculateDaysDelayed,
  getLocalTodayYmd,
  getNowHHMM,
  normalizeHHMM,
  useEscapeKey,
} from '../utils/time';

interface ProcrastinationModalProps {
  isOpen: boolean;
  initialData: PendingProcrastinationPrompt | null;
  editingEntry?: ProcrastinationEntry | null;
  categories: string[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    taskId?: string;
    taskName: string;
    category: string;
    folderName?: string;
    tags?: string[];
    dateLogged: string;
    oldPlannedDate: string;
    newPlannedDate: string;
    startTime?: string;
    endTime?: string;
    durationMin?: number;
    promptStartedAt?: string;
    loggedAt?: string;
    reason: string;
    actionNotes: string;
  }) => void;
}

export const ProcrastinationModal: React.FC<ProcrastinationModalProps> = ({
  isOpen,
  initialData,
  editingEntry,
  categories,
  onClose,
  onSave,
}) => {
  const [taskName, setTaskName] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Personal');
  const [folderName, setFolderName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [dateLogged, setDateLogged] = useState(getLocalTodayYmd());
  const [oldPlannedDate, setOldPlannedDate] = useState(getLocalTodayYmd());
  const [newPlannedDate, setNewPlannedDate] = useState(getLocalTodayYmd());
  const [reason, setReason] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [promptStartedAtIso, setPromptStartedAtIso] = useState('');
  const [promptStartHHMM, setPromptStartHHMM] = useState('');

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setTaskName(editingEntry.taskName);
      setCategory(editingEntry.category || categories[0] || 'Personal');
      setFolderName(editingEntry.folderName || '');
      setTagsText((editingEntry.tags || []).join(', '));
      setDateLogged(editingEntry.dateLogged || getLocalTodayYmd());
      setOldPlannedDate(editingEntry.oldPlannedDate || getLocalTodayYmd());
      setNewPlannedDate(editingEntry.newPlannedDate || getLocalTodayYmd());
      setReason(editingEntry.reason || '');
      setActionNotes(editingEntry.actionNotes || '');
      setPromptStartedAtIso(editingEntry.promptStartedAt || '');
      setPromptStartHHMM(editingEntry.startTime || '');
    } else if (initialData) {
      const openedIso = initialData.promptStartedAt || new Date().toISOString();
      const startedHHMM =
        initialData.promptStartTime || normalizeHHMM(openedIso) || getNowHHMM();
      setTaskName(initialData.taskName);
      setCategory(initialData.category || categories[0] || 'Personal');
      setFolderName(initialData.folderName || '');
      setTagsText((initialData.tags || []).join(', '));
      setDateLogged(getLocalTodayYmd());
      setOldPlannedDate(initialData.oldPlannedDate || getLocalTodayYmd());
      setNewPlannedDate(initialData.newPlannedDate || getLocalTodayYmd());
      setReason('');
      setActionNotes('');
      setPromptStartedAtIso(openedIso);
      setPromptStartHHMM(startedHHMM);
    } else {
      const openedDate = new Date();
      setTaskName('');
      setCategory(categories[0] || 'Personal');
      setFolderName('');
      setTagsText('');
      setDateLogged(getLocalTodayYmd());
      setOldPlannedDate(getLocalTodayYmd());
      setNewPlannedDate(getLocalTodayYmd());
      setReason('');
      setActionNotes('');
      setPromptStartedAtIso(openedDate.toISOString());
      setPromptStartHHMM(getNowHHMM(openedDate));
    }
  }, [isOpen, initialData, editingEntry, categories]);

  if (!isOpen) return null;

  const daysDelayed = calculateDaysDelayed(oldPlannedDate, newPlannedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = taskName.trim();
    if (!trimmedName) return;
    const loggedDate = new Date();
    const loggedIso = editingEntry?.loggedAt || loggedDate.toISOString();
    const startIso = promptStartedAtIso || loggedIso;
    const startHHMM = editingEntry?.startTime || promptStartHHMM || normalizeHHMM(startIso) || getNowHHMM(loggedDate);
    const endHHMM = editingEntry?.endTime || getNowHHMM(loggedDate);
    const elapsedMin =
      editingEntry?.durationMin ??
      Math.max(
        0,
        Math.round(((loggedDate.getTime() - new Date(startIso).getTime()) / 60000) * 100) / 100,
      );

    onSave({
      id: editingEntry?.id,
      taskId: editingEntry?.taskId ?? initialData?.taskId,
      taskName: trimmedName,
      category: category.trim() || 'Personal',
      folderName: folderName.trim() || undefined,
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      dateLogged,
      oldPlannedDate,
      newPlannedDate,
      startTime: startHHMM,
      endTime: endHHMM,
      durationMin: elapsedMin,
      promptStartedAt: startIso,
      loggedAt: loggedIso,
      reason: reason.trim() || 'Unspecified',
      actionNotes: actionNotes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-white/[0.08] dark:bg-[#171a21]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <CalendarClock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {editingEntry
                  ? 'Edit Procrastination Entry'
                  : initialData
                    ? 'Task Rescheduled — Log Delay?'
                    : 'Log Procrastination'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Captured for analytics and the Candence_Logger Excel export.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-mono text-amber-700 dark:text-amber-300">
            <span>
              Start Time: <strong>{promptStartHHMM || getNowHHMM()}</strong>
            </span>
            <span>
              End Time:{' '}
              <strong>
                {editingEntry?.endTime ? editingEntry.endTime : 'Captured when you click Log'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Task Name
              </label>
              <input
                type="text"
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                required
                placeholder="e.g. Finish quarterly report"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Excel Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                {!categories.includes(category) && category && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Date Logged
              </label>
              <input
                type="date"
                value={dateLogged}
                onChange={(e) => setDateLogged(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Old Planned Date
              </label>
              <input
                type="date"
                value={oldPlannedDate}
                onChange={(e) => setOldPlannedDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                New Planned Date
              </label>
              <input
                type="date"
                value={newPlannedDate}
                onChange={(e) => setNewPlannedDate(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2">
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
              Days Delayed (New − Old)
            </span>
            <div className="flex items-center gap-3">
              {promptStartHHMM && (
                <span className="font-mono text-[11px] text-amber-700/80 dark:text-amber-300/80">
                  Prompt started {promptStartHHMM}
                </span>
              )}
              <span className="font-mono text-sm font-semibold text-amber-700 dark:text-amber-200">
                {daysDelayed > 0 ? `+${daysDelayed}` : daysDelayed} {Math.abs(daysDelayed) === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Reason / Trigger
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {COMMON_PROCRASTINATION_TRIGGERS.map((chip) => {
                const active = reason === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setReason(chip)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-200'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-300 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Or type custom reason..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Action Taken / Notes
            </label>
            <textarea
              rows={2}
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder="e.g. Split into two 20-minute subtasks for tomorrow morning"
              className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Folder (optional)
              </label>
              <input
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Project / Folder name"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="e.g. urgent, deep-work"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-amber-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.06]"
            >
              {initialData && !editingEntry ? 'Skip Logging' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
            >
              {editingEntry ? 'Save Changes' : 'Save Delay Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
