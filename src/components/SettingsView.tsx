import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  FolderSync,
  HardDrive,
  Moon,
  Sun,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { LocalFolderStateInfo } from '../services/localFolderStorage';
import {
  Habit,
  PomodoroSettings,
  ProcrastinationEntry,
  ProjectFolder,
  SessionRecord,
  ThemeMode,
} from '../types';
import { ExcelExportPanel } from './ExcelExportPanel';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  pomodoroSettings: PomodoroSettings;
  localFolderState: LocalFolderStateInfo;
  isLocalFolderBusy: boolean;
  localFolderMessage: { type: 'success' | 'error'; text: string } | null;
  folders: ProjectFolder[];
  habits: Habit[];
  procrastinations: ProcrastinationEntry[];
  sessions: SessionRecord[];
  categories: string[];
  onAddCategory: (name: string) => void;
  onRemoveCategory: (name: string) => void;
  onOpenAddProcrastination: () => void;
  onConnectDocumentsFolder: () => Promise<void>;
  onSyncDocumentsFolderNow: () => Promise<void>;
  onRestoreDocumentsFolder: () => Promise<void>;
  onDisconnectDocumentsFolder: () => Promise<void>;
  onExportBackupFile: () => void;
  onImportBackupFile: (file: File) => Promise<void>;
  onUpdatePomodoroSettings: (settings: PomodoroSettings) => void;
  onNotify?: (type: 'success' | 'info' | 'error', title: string, detail: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onChangeTheme,
  pomodoroSettings,
  localFolderState,
  isLocalFolderBusy,
  localFolderMessage,
  folders,
  habits,
  procrastinations,
  sessions,
  categories,
  onAddCategory,
  onRemoveCategory,
  onOpenAddProcrastination,
  onConnectDocumentsFolder,
  onSyncDocumentsFolderNow,
  onRestoreDocumentsFolder,
  onDisconnectDocumentsFolder,
  onExportBackupFile,
  onImportBackupFile,
  onUpdatePomodoroSettings,
  onNotify,
}) => {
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
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          Settings &amp; Excel Export
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Candence_Logger Excel export, local JSON backups, independent categories, offline storage, timer defaults, and appearance
        </p>
      </div>

      {/* Excel Export, JSON Backup & Category Manager */}
      <ExcelExportPanel
        folders={folders}
        habits={habits}
        procrastinations={procrastinations}
        sessions={sessions}
        categories={categories}
        onAddCategory={onAddCategory}
        onRemoveCategory={onRemoveCategory}
        onDownloadJsonBackup={onExportBackupFile}
        onRestoreJsonBackup={(file) => {
          void onImportBackupFile(file);
        }}
        onOpenAddProcrastination={onOpenAddProcrastination}
        onNotify={onNotify}
      />

      {/* Offline Storage & Dedicated Documents/Cadence Folder */}
      <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Device Storage &amp; Documents Folder Sync
            </h2>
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
                  : '100% Offline Active'}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            All data is permanently stored on this device via IndexedDB and localStorage — zero internet or login required.
            {localFolderState.isSupported
              ? ' You can also link a Documents folder to auto-mirror readable JSON backups into a Cadence subfolder.'
              : ' Use Export JSON Backup above anytime to copy backups to your device Files app.'}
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
                      ? `Saves tasks.json, habits.json, sessions.json, countdowns.json, procrastinations.json, calendar.json, and cadence-workspace.json.${
                          formattedLastSync ? ` Last synced ${formattedLastSync}.` : ''
                        }`
                      : localFolderState.status === 'needs-permission'
                        ? 'Grant folder permission to resume auto-saving to your Documents/Cadence subfolder.'
                        : 'Select your Documents directory to create a dedicated offline backup folder.'}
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
                      {isLocalFolderBusy ? 'Creating Folder...' : 'Link Documents Folder'}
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

