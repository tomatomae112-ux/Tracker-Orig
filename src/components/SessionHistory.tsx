import React, { useState } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { SessionRecord } from '../types';
import {
  formatDateShort,
  formatHoursMinutes,
  formatTimeShort,
} from '../utils/time';
import { SourceBadge } from './PriorityBadge';
import { ConfirmModal } from './ConfirmModal';

interface SessionHistoryProps {
  sessions: SessionRecord[];
  onDeleteSession: (sessionId: string) => Promise<void> | void;
}

export const SessionHistory: React.FC<SessionHistoryProps> = ({
  sessions,
  onDeleteSession,
}) => {
  const [deletingSession, setDeletingSession] = useState<SessionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deletingSession) return;
    setIsDeleting(true);
    try {
      await onDeleteSession(deletingSession.id);
      setDeletingSession(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      id="history-section"
      aria-label="Completed Sessions"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Completed Sessions
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            · {sessions.length} total
          </span>
        </div>
      </div>

      {sessions.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No completed sessions yet
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="group min-h-[56px] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.025] transition-colors"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {session.taskTitle}
                  </p>
                  {session.source && <SourceBadge source={session.source} />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>{session.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateShort(session.startTime)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {formatTimeShort(session.startTime)} – {formatTimeShort(session.endTime)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="text-left sm:text-right">
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatHoursMinutes(session.durationSeconds)}
                  </p>
                  <div className="mt-0.5 flex items-center sm:justify-end gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Saved offline</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDeletingSession(session)}
                  aria-label={`Delete record for ${session.taskTitle}`}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        isOpen={Boolean(deletingSession)}
        title="Delete completed session?"
        description={
          deletingSession
            ? `Remove "${deletingSession.taskTitle}" (${formatHoursMinutes(deletingSession.durationSeconds)}) from your local session history.`
            : ''
        }
        confirmLabel="Delete Session"
        variant="danger"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeletingSession(null);
        }}
      />
    </section>
  );
};

