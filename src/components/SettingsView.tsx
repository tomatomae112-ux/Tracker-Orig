import React from 'react';
import {
  Calendar,
  Flame,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Timer,
} from 'lucide-react';
import { GoogleCalendarItem, PomodoroSettings, ThemeMode } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SettingsViewProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  isConnected: boolean;
  userEmail: string | null;
  isLoggingIn: boolean;
  isLoadingCalendars: boolean;
  calendarLoadError: string | null;
  calendars: GoogleCalendarItem[];
  selectedCalendarId: string;
  habitsCalendarId: string;
  autoLogSessionsToCalendar: boolean;
  pomodoroSettings: PomodoroSettings;
  isOnline: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectCalendar: (calendarId: string) => void;
  onSelectHabitsCalendar: (calendarId: string) => void;
  onToggleAutoLogSessions: (enabled: boolean) => void;
  onUpdatePomodoroSettings: (settings: PomodoroSettings) => void;
  onRefreshCalendars: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onChangeTheme,
  isConnected,
  userEmail,
  isLoggingIn,
  isLoadingCalendars,
  calendarLoadError,
  calendars,
  selectedCalendarId,
  habitsCalendarId,
  autoLogSessionsToCalendar,
  pomodoroSettings,
  isOnline,
  onSignIn,
  onSignOut,
  onSelectCalendar,
  onSelectHabitsCalendar,
  onToggleAutoLogSessions,
  onUpdatePomodoroSettings,
  onRefreshCalendars,
}) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Google Calendars, timer defaults, and appearance
        </p>
      </div>

      {/* Google Account & Calendar Routing */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-blue-500" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Google Account & Calendar Sync
            </h2>
          </div>

          {isConnected && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onRefreshCalendars}
                disabled={isLoadingCalendars || !isOnline}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingCalendars ? 'animate-spin' : ''}`}
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>

        <div className="p-6 space-y-6">
          {!isConnected ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Sign in with Google to configure dedicated calendars for Focus Sessions and Habits,
                and keep Google Tasks synced.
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
            </div>
          ) : (
            <div className="space-y-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Connected as{' '}
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {userEmail}
                </span>
              </p>

              {/* Time Tracked Calendar */}
              <div>
                <label
                  htmlFor="settings-time-calendar"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Time Tracked Calendar (Finished Focus Sessions)
                </label>
                <select
                  id="settings-time-calendar"
                  value={selectedCalendarId}
                  onChange={(e) => onSelectCalendar(e.target.value)}
                  disabled={calendars.length === 0}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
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
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Destination calendar for logged focus sessions.
                </p>

                <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoLogSessionsToCalendar}
                    onChange={(e) => onToggleAutoLogSessions(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600"
                  />
                  <span>Automatically log finished timer sessions to Google Calendar</span>
                </label>
              </div>

              {/* Dedicated Habits Google Calendar */}
              <div className="pt-4 border-t border-slate-200/80 dark:border-white/[0.07]">
                <label
                  htmlFor="settings-habits-calendar"
                  className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  <Flame className="w-4 h-4 text-emerald-500" aria-hidden="true" />
                  <span>Habits Calendar (Dedicated Google Calendar for Habits)</span>
                </label>
                <select
                  id="settings-habits-calendar"
                  value={habitsCalendarId}
                  onChange={(e) => onSelectHabitsCalendar(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  <option value="none">Local only (do not sync habits to Google Calendar)</option>
                  {calendars.map((cal) => (
                    <option key={cal.id} value={cal.id}>
                      {cal.primary ? `${cal.summary} (Primary)` : cal.summary}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Separate from your Time Tracked calendar. Syncs completed daily habits to Calendar.
                </p>
              </div>

              {calendarLoadError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {calendarLoadError}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Pomodoro Defaults */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center gap-2.5">
          <Timer className="w-4 h-4 text-blue-500" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Focus Timer & Pomodoro Defaults
          </h2>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Focus (min)
              </label>
              <input
                type="number"
                min={1}
                max={180}
                value={pomodoroSettings.focusMinutes}
                onChange={(e) =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    focusMinutes: Math.max(1, Number(e.target.value) || 25),
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Short Break (min)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={pomodoroSettings.shortBreakMinutes}
                onChange={(e) =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    shortBreakMinutes: Math.max(1, Number(e.target.value) || 5),
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Long Break (min)
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={pomodoroSettings.longBreakMinutes}
                onChange={(e) =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    longBreakMinutes: Math.max(1, Number(e.target.value) || 15),
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                Long Break Every
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={pomodoroSettings.cyclesBeforeLongBreak}
                onChange={(e) =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    cyclesBeforeLongBreak: Math.max(1, Number(e.target.value) || 4),
                  })
                }
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={pomodoroSettings.autoStartNext}
              onChange={(e) =>
                onUpdatePomodoroSettings({
                  ...pomodoroSettings,
                  autoStartNext: e.target.checked,
                })
              }
              className="rounded border-slate-300 dark:border-slate-600 text-blue-600"
            />
            <span>Automatically start breaks and next focus cycle</span>
          </label>
        </div>
      </section>

      {/* Theme Appearance */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Calm low-glare dark theme or crisp light mode
          </p>
        </div>

        <div className="flex items-center p-1 rounded-lg bg-slate-100/80 dark:bg-[#111318] border border-slate-200/70 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => onChangeTheme('dark')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium ${
              theme === 'dark'
                ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme('light')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium ${
              theme === 'light'
                ? 'bg-white dark:bg-[#242936] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
        </div>
      </section>
    </div>
  );
};
