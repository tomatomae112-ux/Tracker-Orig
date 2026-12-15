import React, { useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  Flame,
  FolderOpen,
  FolderSync,
  HardDrive,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { LocalFolderStateInfo } from '../services/localFolderStorage';
import { GoogleCalendarItem, PomodoroSettings, ThemeMode } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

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
  localFolderState: LocalFolderStateInfo;
  isLocalFolderBusy: boolean;
  localFolderMessage: { type: 'success' | 'error'; text: string } | null;
  onConnectDocumentsFolder: () => Promise<void>;
  onSyncDocumentsFolderNow: () => Promise<void>;
  onRestoreDocumentsFolder: () => Promise<void>;
  onDisconnectDocumentsFolder: () => Promise<void>;
  onExportBackupFile: () => void;
  onImportBackupFile: (file: File) => Promise<void>;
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
  localFolderState,
  isLocalFolderBusy,
  localFolderMessage,
  onConnectDocumentsFolder,
  onSyncDocumentsFolderNow,
  onRestoreDocumentsFolder,
  onDisconnectDocumentsFolder,
  onExportBackupFile,
  onImportBackupFile,
  onSignIn,
  onSignOut,
  onSelectCalendar,
  onSelectHabitsCalendar,
  onToggleAutoLogSessions,
  onUpdatePomodoroSettings,
  onRefreshCalendars,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const formattedLastSync = localFolderState.lastSyncedAt
    ? new Date(localFolderState.lastSyncedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Offline storage, Documents/Cadence sync, Google Calendars, timer defaults, and appearance
        </p>
      </div>

      {/* Offline Storage & Dedicated Documents/Cadence Folder */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Offline Storage &amp; Documents Folder
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border ${
                localFolderState.status === 'connected'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : localFolderState.status === 'needs-permission'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-100 dark:bg-white/[0.05] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400'
              }`}
            >
              {localFolderState.status === 'connected'
                ? 'Documents/Cadence Active'
                : localFolderState.status === 'needs-permission'
                  ? 'Permission Needed'
                  : localFolderState.isSupported
                    ? 'Browser Offline Active'
                    : 'Browser Offline Active'}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Cadence works completely offline using cached app files and local browser storage.
            {localFolderState.isSupported
              ? ' You can also link your Documents folder to automatically save a separate "Cadence" subfolder with readable JSON backups and a README.'
              : ' Export or restore a JSON backup file anytime to save a copy inside your device Documents or Files app.'}
          </p>

          {localFolderState.isSupported && (
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#13161D] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-blue-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {localFolderState.folderLabel
                        ? `Linked folder: ${localFolderState.folderLabel}`
                        : 'No Documents folder linked yet'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {localFolderState.status === 'connected'
                      ? `Automatically creates a separate "Cadence" subfolder containing README.txt, cadence-workspace.json, tasks.json, habits.json, sessions.json, and countdowns.json.${
                          formattedLastSync ? ` Last synced ${formattedLastSync}.` : ''
                        }`
                      : localFolderState.status === 'needs-permission'
                        ? 'Your browser requires permission approval after reload to resume auto-writing into your Documents/Cadence folder.'
                        : 'Opens your OS Documents directory so Cadence can create a dedicated "Cadence" subfolder for your data.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {localFolderState.status === 'disconnected' ? (
                  <button
                    type="button"
                    disabled={isLocalFolderBusy}
                    onClick={onConnectDocumentsFolder}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>
                      {isLocalFolderBusy
                        ? 'Creating Folder...'
                        : 'Select Documents & Create Cadence Folder'}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isLocalFolderBusy}
                      onClick={onSyncDocumentsFolderNow}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 transition-colors"
                    >
                      <FolderSync className="w-3.5 h-3.5" />
                      <span>
                        {localFolderState.status === 'needs-permission'
                          ? 'Grant Access & Sync Now'
                          : isLocalFolderBusy
                            ? 'Syncing...'
                            : 'Sync Folder Now'}
                      </span>
                    </button>

                    {!confirmRestore ? (
                      <button
                        type="button"
                        disabled={isLocalFolderBusy}
                        onClick={() => setConfirmRestore(true)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Restore from Folder</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isLocalFolderBusy}
                          onClick={async () => {
                            await onRestoreDocumentsFolder();
                            setConfirmRestore(false);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium"
                        >
                          Confirm Overwrite
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRestore(false)}
                          className="min-h-[36px] px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isLocalFolderBusy}
                      onClick={onConnectDocumentsFolder}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <span>Change Folder</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLocalFolderBusy}
                      onClick={onDisconnectDocumentsFolder}
                      aria-label="Unlink Documents folder"
                      className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Unlink</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Portable Backup Export / Import (Desktop, Tablet & Mobile friendly) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Portable workspace backup (save to Files / Documents on mobile or tablet):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportBackupFile}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Backup</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    await onImportBackupFile(file);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup</span>
              </button>
            </div>
          </div>

          {localFolderMessage && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                localFolderMessage.type === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {localFolderMessage.type === 'success' && (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{localFolderMessage.text}</span>
            </p>
          )}
        </div>
      </section>

      {/* Google Account & Calendar Routing */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-4 h-4 text-blue-500" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Google Account &amp; Calendar Sync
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

        <div className="p-4 sm:p-6 space-y-6">
          {!isConnected ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Sign in with Google to configure dedicated calendars for Focus Sessions and Habits,
                and keep Google Tasks synced when online.
              </p>
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isLoggingIn || !isOnline}
                label={
                  !isOnline
                    ? 'Offline — Sign in when online'
                    : isLoggingIn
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
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center gap-2.5">
          <Timer className="w-4 h-4 text-blue-500" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Focus Timer &amp; Pomodoro Defaults
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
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
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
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
