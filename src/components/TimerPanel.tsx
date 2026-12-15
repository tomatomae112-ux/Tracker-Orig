import React, { useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  CloudOff,
  ExternalLink,
  Flame,
  Hourglass,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Square,
  Timer,
  X,
} from 'lucide-react';
import {
  FocusItem,
  PomodoroPhase,
  PomodoroSettings,
  StatusBanner,
  TimerMode,
} from '../types';
import { formatHMS, formatHoursMinutesLong } from '../utils/time';
import { PriorityBadge, SourceBadge } from './PriorityBadge';

interface TimerPanelProps {
  mode: TimerMode;
  pomodoroPhase: PomodoroPhase;
  pomodoroCycle: number;
  completedPomodorosToday: number;
  pomodoroSettings: PomodoroSettings;
  countdownTargetSeconds: number;
  activeItem: FocusItem | null;
  displaySeconds: number;
  elapsedSeconds: number;
  isRunning: boolean;
  isSaving: boolean;
  todaySeconds: number;
  todaySessionCount: number;
  targetCalendarLabel: string;
  autoLogSessionsToCalendar: boolean;
  isCalendarConnected: boolean;
  isOnline: boolean;
  statusBanner: StatusBanner | null;
  onChangeMode: (mode: TimerMode) => void;
  onUpdatePomodoroSettings: (next: PomodoroSettings) => void;
  onSetCountdownDuration: (seconds: number) => void;
  onSkipPomodoroPhase: () => void;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onLogSessionFromBanner: (sessionId: string) => void;
  onReconnectGoogle: () => void;
  onDismissBanner: () => void;
}

export const TimerPanel: React.FC<TimerPanelProps> = ({
  mode,
  pomodoroPhase,
  pomodoroCycle,
  completedPomodorosToday,
  pomodoroSettings,
  countdownTargetSeconds,
  activeItem,
  displaySeconds,
  elapsedSeconds,
  isRunning,
  isSaving,
  todaySeconds,
  todaySessionCount,
  targetCalendarLabel,
  autoLogSessionsToCalendar,
  isCalendarConnected,
  isOnline,
  statusBanner,
  onChangeMode,
  onUpdatePomodoroSettings,
  onSetCountdownDuration,
  onSkipPomodoroPhase,
  onStart,
  onPause,
  onStop,
  onDiscard,
  onLogSessionFromBanner,
  onReconnectGoogle,
  onDismissBanner,
}) => {
  const [showPomodoroConfig, setShowPomodoroConfig] = useState(false);

  const hasElapsed = elapsedSeconds > 0;
  const isBreakPhase = mode === 'pomodoro' && pomodoroPhase !== 'focus';

  // Countdown HH / MM / SS editable parts
  const cdHours = Math.floor(countdownTargetSeconds / 3600);
  const cdMinutes = Math.floor((countdownTargetSeconds % 3600) / 60);
  const cdSeconds = countdownTargetSeconds % 60;

  const updateCountdownPart = (part: 'h' | 'm' | 's', val: number) => {
    const safe = Math.max(0, Number.isNaN(val) ? 0 : val);
    const nextH = part === 'h' ? Math.min(23, safe) : cdHours;
    const nextM = part === 'm' ? Math.min(59, safe) : cdMinutes;
    const nextS = part === 's' ? Math.min(59, safe) : cdSeconds;
    const total = nextH * 3600 + nextM * 60 + nextS;
    onSetCountdownDuration(Math.max(10, total));
  };

  return (
    <section
      id="timer-section"
      aria-label="Focus Timer"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden transition-colors"
    >
      {/* Top Bar with Mode Switcher */}
      <div className="px-5 sm:px-7 py-3.5 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100/80 dark:bg-[#111318] rounded-lg border border-slate-200/70 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => onChangeMode('pomodoro')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'pomodoro'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pomodoro</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('stopwatch')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'stopwatch'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Stopwatch</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode('countdown')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'countdown'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Countdown</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {mode === 'pomodoro' && (
            <>
              <span className={`tabular-nums ${isBreakPhase ? 'text-teal-600 dark:text-teal-400' : ''}`}>
                {pomodoroPhase === 'focus'
                  ? `Focus · Cycle ${pomodoroCycle}/${pomodoroSettings.cyclesBeforeLongBreak}`
                  : pomodoroPhase === 'shortBreak'
                    ? 'Short Break'
                    : 'Long Break'}
              </span>
              <button
                type="button"
                onClick={() => setShowPomodoroConfig((v) => !v)}
                aria-label="Configure Pomodoro durations"
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {mode !== 'pomodoro' && (
            <span className={isRunning ? 'text-blue-600 dark:text-blue-400' : ''}>
              {isRunning ? 'Running' : hasElapsed ? 'Paused' : 'Ready'}
            </span>
          )}
        </div>
      </div>

      {/* Pomodoro Configuration Drawer */}
      {mode === 'pomodoro' && showPomodoroConfig && (
        <div className="px-6 sm:px-8 py-4 bg-slate-50/70 dark:bg-[#13161D] border-b border-slate-200/80 dark:border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Pomodoro Settings
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    focusMinutes: 25,
                    shortBreakMinutes: 5,
                    longBreakMinutes: 15,
                  })
                }
                className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#1D212B]"
              >
                25 / 5 Classic
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    focusMinutes: 50,
                    shortBreakMinutes: 10,
                    longBreakMinutes: 25,
                  })
                }
                className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#1D212B]"
              >
                50 / 10 Deep
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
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
                className="w-full min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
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
                className="w-full min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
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
                className="w-full min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                Cycles / Long
              </label>
              <input
                type="number"
                min={2}
                max={8}
                value={pomodoroSettings.cyclesBeforeLongBreak}
                onChange={(e) =>
                  onUpdatePomodoroSettings({
                    ...pomodoroSettings,
                    cyclesBeforeLongBreak: Math.max(2, Number(e.target.value) || 4),
                  })
                }
                className="w-full min-h-[38px] px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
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
      )}

      <div className="p-6 sm:p-8">
        {/* Active focus item header */}
        <div className="min-w-0">
          {isBreakPhase ? (
            <>
              <p className="text-xs font-medium text-teal-600 dark:text-teal-400">
                Rest & Recharge
              </p>
              <h1 className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {pomodoroPhase === 'shortBreak' ? 'Short Break' : 'Long Break'}
              </h1>
            </>
          ) : activeItem ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <SourceBadge source={activeItem.source} />
                {activeItem.priority && <PriorityBadge priority={activeItem.priority} />}
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  · {activeItem.projectLabel}
                </span>
              </div>
              <h1 className="mt-2.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {activeItem.title}
              </h1>
            </>
          ) : (
            <>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                No item selected
              </p>
              <h1 className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Select a task or event to focus
              </h1>
            </>
          )}
        </div>

        {/* Live HH:MM:SS display + Countdown configuration when idle */}
        <div className="my-7 sm:my-9 flex flex-col items-start">
          <div
            className="font-mono tabular-nums text-5xl sm:text-7xl font-medium tracking-tight text-slate-900 dark:text-white select-all"
            aria-live="off"
          >
            {formatHMS(displaySeconds)}
          </div>

          {mode === 'countdown' && !isBreakPhase && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={23}
                  aria-label="Countdown hours"
                  value={cdHours}
                  onChange={(e) => updateCountdownPart('h', Number(e.target.value))}
                  className="w-14 min-h-[38px] px-2 py-1.5 text-xs font-mono tabular-nums text-center rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">h</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  aria-label="Countdown minutes"
                  value={cdMinutes}
                  onChange={(e) => updateCountdownPart('m', Number(e.target.value))}
                  className="w-14 min-h-[38px] px-2 py-1.5 text-xs font-mono tabular-nums text-center rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">m</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  aria-label="Countdown seconds"
                  value={cdSeconds}
                  onChange={(e) => updateCountdownPart('s', Number(e.target.value))}
                  className="w-14 min-h-[38px] px-2 py-1.5 text-xs font-mono tabular-nums text-center rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">s</span>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { label: '15m', sec: 15 * 60 },
                  { label: '30m', sec: 30 * 60 },
                  { label: '45m', sec: 45 * 60 },
                  { label: '1h', sec: 60 * 60 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onSetCountdownDuration(preset.sec)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      countdownTargetSeconds === preset.sec
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {isBreakPhase
              ? 'Break time is not logged to your calendar.'
              : isCalendarConnected && isOnline
                ? autoLogSessionsToCalendar
                  ? `Sessions save locally and log to ${targetCalendarLabel}.`
                  : `Sessions save locally. Log to ${targetCalendarLabel} anytime.`
                : !isOnline
                  ? 'Offline · Finished sessions save locally.'
                  : 'Sessions save locally. Connect Google to log to Calendar.'}
          </p>
        </div>

        {/* Primary timer controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!isRunning ? (
            <button
              type="button"
              onClick={onStart}
              disabled={(!activeItem && !isBreakPhase) || isSaving}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 active:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-[#1D212B] disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>{hasElapsed ? 'Resume' : isBreakPhase ? 'Start Break' : 'Start'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-slate-100 dark:bg-[#1D212B] text-slate-900 dark:text-slate-100 text-sm font-medium border border-slate-200 dark:border-white/[0.08] hover:bg-slate-200/70 dark:hover:bg-[#242936] transition-colors whitespace-nowrap shrink-0"
            >
              <Pause className="w-4 h-4" aria-hidden="true" />
              <span>Pause</span>
            </button>
          )}

          {!isBreakPhase && (isRunning || hasElapsed) && (
            <button
              type="button"
              onClick={onStop}
              disabled={isSaving || elapsedSeconds < 1}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-sm font-medium hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>{isSaving ? 'Logging...' : 'Stop & Log'}</span>
            </button>
          )}

          {isBreakPhase && (
            <button
              type="button"
              onClick={onSkipPomodoroPhase}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
            >
              <SkipForward className="w-4 h-4" aria-hidden="true" />
              <span>Skip Break</span>
            </button>
          )}

          {!isRunning && hasElapsed && !isBreakPhase && (
            <button
              type="button"
              onClick={onDiscard}
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Status message after stopping/completing */}
        {statusBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-6 flex items-start justify-between gap-3 rounded-lg border p-4 text-sm ${
              statusBanner.type === 'success'
                ? 'bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200'
                : statusBanner.type === 'warning'
                  ? 'bg-amber-50/80 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-950 dark:text-amber-200'
                  : statusBanner.type === 'info'
                    ? 'bg-blue-50/80 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-blue-950 dark:text-blue-200'
                    : 'bg-red-50/80 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-950 dark:text-red-200'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              {statusBanner.type === 'success' ? (
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : statusBanner.type === 'warning' ? (
                <CloudOff
                  className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : statusBanner.type === 'info' ? (
                <BellRing
                  className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-medium">{statusBanner.title}</p>
                <p className="mt-0.5 text-xs opacity-90">{statusBanner.detail}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {statusBanner.requiresReconnect && (
                    <button
                      type="button"
                      onClick={onReconnectGoogle}
                      disabled={!isOnline}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium disabled:opacity-50"
                    >
                      Reconnect Google Calendar
                    </button>
                  )}
                  {statusBanner.actionLabel && statusBanner.actionSessionId && (
                    <button
                      type="button"
                      onClick={() => onLogSessionFromBanner(statusBanner.actionSessionId!)}
                      disabled={isSaving || !isCalendarConnected || !isOnline}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
                    >
                      {statusBanner.actionLabel}
                    </button>
                  )}
                  {statusBanner.linkUrl && (
                    <a
                      href={statusBanner.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2 hover:opacity-80"
                    >
                      <span>{statusBanner.linkLabel || 'Open in Google Calendar'}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissBanner();
              }}
              aria-label="Dismiss status message"
              className="p-1.5 rounded-md opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-opacity shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Today's completed summary strip */}
      <div className="border-t border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#13161D] px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <span>Completed today</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatHoursMinutesLong(todaySeconds)}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {todaySessionCount} {todaySessionCount === 1 ? 'session' : 'sessions'}
          </span>
          {completedPomodorosToday > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{completedPomodorosToday} pomodoros</span>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
