import React from 'react';
import { Calendar, LogOut, RefreshCw } from 'lucide-react';
import { GoogleCalendarItem } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CalendarSettingsProps {
  isConnected: boolean;
  userEmail: string | null;
  isLoggingIn: boolean;
  isLoadingCalendars: boolean;
  calendarLoadError: string | null;
  calendars: GoogleCalendarItem[];
  selectedCalendarId: string;
  autoLogSessionsToCalendar: boolean;
  isOnline: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectCalendar: (calendarId: string) => void;
  onToggleAutoLogSessions: (enabled: boolean) => void;
  onRefreshCalendars: () => void;
}

export const CalendarSettings: React.FC<CalendarSettingsProps> = ({
  isConnected,
  userEmail,
  isLoggingIn,
  isLoadingCalendars,
  calendarLoadError,
  calendars,
  selectedCalendarId,
  autoLogSessionsToCalendar,
  isOnline,
  onSignIn,
  onSignOut,
  onSelectCalendar,
  onToggleAutoLogSessions,
  onRefreshCalendars,
}) => {
  return (
    <section
      id="calendar-settings"
      aria-label="Google Calendar Settings"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Time Tracked Calendar
          </h2>
        </div>

        {isConnected && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        )}
      </div>

      <div className="p-6 space-y-4">
        {!isConnected ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Connect Google to sync Tasks, load Calendars, and log completed focus blocks.
            </p>
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isLoggingIn || !isOnline}
              label={
                isLoggingIn
                  ? 'Connecting...'
                  : userEmail
                    ? 'Reconnect Google Account'
                    : 'Sign in with Google'
              }
            />
            {!isOnline && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Offline · Sessions save locally until you reconnect.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Connected as{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">{userEmail}</span>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="destination-calendar-select"
                  className="text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Destination calendar for finished sessions
                </label>
                <button
                  type="button"
                  onClick={onRefreshCalendars}
                  disabled={isLoadingCalendars || !isOnline}
                  aria-label="Refresh calendar list"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isLoadingCalendars ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>
              </div>

              {isLoadingCalendars && calendars.length === 0 ? (
                <div className="h-[42px] w-full rounded-lg bg-slate-100 dark:bg-[#1D212B] animate-pulse" />
              ) : (
                <select
                  id="destination-calendar-select"
                  value={selectedCalendarId}
                  onChange={(e) => onSelectCalendar(e.target.value)}
                  disabled={calendars.length === 0}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 transition-colors"
                >
                  {calendars.length === 0 ? (
                    <option value="primary">Primary calendar</option>
                  ) : (
                    calendars.map((cal) => (
                      <option key={cal.id} value={cal.id}>
                        {cal.primary ? `${cal.summary} (Primary)` : cal.summary}
                      </option>
                    ))
                  )}
                </select>
              )}

              {calendarLoadError && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{calendarLoadError}</p>
              )}

              <label className="mt-3.5 inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoLogSessionsToCalendar}
                  onChange={(e) => onToggleAutoLogSessions(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600"
                />
                <span>Auto-log finished sessions on Stop</span>
              </label>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
