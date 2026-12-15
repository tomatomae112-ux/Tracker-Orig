import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CloudOff,
  ExternalLink,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { SessionRecord } from '../types';
import {
  formatDateShort,
  formatHoursMinutes,
  formatTimeShort,
  useEscapeKey,
} from '../utils/time';
import { SourceBadge } from './PriorityBadge';

interface SessionHistoryProps {
  sessions: SessionRecord[];
  isCalendarConnected: boolean;
  isOnline: boolean;
  syncingSessionId: string | null;
  isSyncingAll: boolean;
  onSyncSession: (sessionId: string) => void;
  onSyncAllPending: () => void;
  onDeleteSession: (sessionId: string, alsoDeleteFromCalendar: boolean) => Promise<void> | void;
}

export const SessionHistory: React.FC<SessionHistoryProps> = ({
  sessions,
  isCalendarConnected,
  isOnline,
  syncingSessionId,
  isSyncingAll,
  onSyncSession,
  onSyncAllPending,
  onDeleteSession,
}) => {
  const [deletingSession, setDeletingSession] = useState<SessionRecord | null>(null);
  const [alsoDeleteCalendarEvent, setAlsoDeleteCalendarEvent] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  const pendingCount = sessions.filter((s) => s.syncStatus !== 'synced').length;

  useEscapeKey(Boolean(deletingSession), () => {
    if (!isDeleting) setDeletingSession(null);
  });

  const openDeleteConfirm = (session: SessionRecord) => {
    const canDeleteCalendar =
      Boolean(session.calendarEventId && session.calendarId) && isCalendarConnected && isOnline;
    setAlsoDeleteCalendarEvent(canDeleteCalendar);
    setDeletingSession(session);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSession) return;
    setIsDeleting(true);
    try {
      const shouldDeleteCal =
        Boolean(deletingSession.calendarEventId && deletingSession.calendarId) &&
        alsoDeleteCalendarEvent &&
        isCalendarConnected &&
        isOnline;
      await onDeleteSession(deletingSession.id, shouldDeleteCal);
      setDeletingSession(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasLinkedCalendarEvent = Boolean(
    deletingSession?.calendarEventId && deletingSession?.calendarId,
  );
  const canDeleteLinkedEvent = hasLinkedCalendarEvent && isCalendarConnected && isOnline;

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

        {pendingCount > 0 && (
          <button
            type="button"
            onClick={onSyncAllPending}
            disabled={!isCalendarConnected || !isOnline || isSyncingAll}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111318] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingAll ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isSyncingAll ? 'Logging...' : `Log ${pendingCount} to Calendar`}</span>
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No completed sessions yet
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {sessions.map((session) => {
            const isSynced = session.syncStatus === 'synced';
            const isSyncing = syncingSessionId === session.id;

            return (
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
                  {session.syncStatus === 'failed' && session.syncError && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {session.syncError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatHoursMinutes(session.durationSeconds)}
                    </p>
                    <div className="mt-0.5 flex items-center sm:justify-end gap-1.5 text-xs">
                      {isSynced ? (
                        <>
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Saved to {session.calendarName || 'Google Calendar'}
                          </span>
                          {session.calendarEventLink && (
                            <a
                              href={session.calendarEventLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Open event in Google Calendar"
                              className="text-slate-400 hover:text-blue-500 transition-colors ml-0.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </>
                      ) : (
                        <>
                          <CloudOff
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-amber-700 dark:text-amber-400">Saved locally</span>
                          {isCalendarConnected && isOnline && (
                            <button
                              type="button"
                              onClick={() => onSyncSession(session.id)}
                              disabled={isSyncing}
                              className="ml-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-2 disabled:opacity-50"
                            >
                              {isSyncing ? 'Logging...' : 'Log to Calendar'}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDeleteConfirm(session)}
                    aria-label={`Delete record for ${session.taskTitle}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Delete Session + Optional Linked Google Calendar Event Confirmation Dialog */}
      {deletingSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-session-title"
          onClick={() => {
            if (!isDeleting) setDeletingSession(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="delete-session-title"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Delete completed session?
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {deletingSession.taskTitle}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatDateShort(deletingSession.startTime)} ·{' '}
                  {formatTimeShort(deletingSession.startTime)} –{' '}
                  {formatTimeShort(deletingSession.endTime)} (
                  {formatHoursMinutes(deletingSession.durationSeconds)})
                </p>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={(e) => {
                  e.stopPropagation();
                  setDeletingSession(null);
                }}
                aria-label="Close confirmation dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {hasLinkedCalendarEvent ? (
              <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#111318] p-3.5 space-y-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={canDeleteLinkedEvent && alsoDeleteCalendarEvent}
                    disabled={!canDeleteLinkedEvent || isDeleting}
                    onChange={(e) => setAlsoDeleteCalendarEvent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-white/20 text-rose-600 focus:ring-rose-500"
                  />
                  <span className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                    <span className="font-medium inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" aria-hidden="true" />
                      Also delete from Google Calendar
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Removes the matching event from{' '}
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {deletingSession.calendarName || 'Google Calendar'}
                      </span>
                      .
                    </span>
                  </span>
                </label>
                {!canDeleteLinkedEvent && (
                  <p className="pl-6 text-[11px] text-amber-600 dark:text-amber-400">
                    Connect Google Calendar while online to delete the synced calendar event too.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This session has not created a linked Google Calendar event. Only the local session
                record will be deleted.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingSession(null)}
                className="min-h-[38px] px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium disabled:opacity-50"
              >
                {isDeleting
                  ? 'Deleting...'
                  : canDeleteLinkedEvent && alsoDeleteCalendarEvent
                    ? 'Delete Session & Calendar Event'
                    : 'Delete Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
