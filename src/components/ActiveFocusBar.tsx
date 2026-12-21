import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronUp,
  Flame,
  Hourglass,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { FocusItem, PomodoroPhase, TimerMode } from '../types';
import { formatHMS, useEscapeKey } from '../utils/time';

interface ActiveFocusBarProps {
  visible: boolean;
  isMinimized: boolean;
  activeItem: FocusItem | null;
  mode: TimerMode;
  pomodoroPhase: PomodoroPhase;
  pomodoroCycle: number;
  cyclesBeforeLongBreak: number;
  countdownTargetSeconds: number;
  displaySeconds: number;
  elapsedSeconds: number;
  isRunning: boolean;
  isSaving: boolean;
  onToggleMinimize: () => void;
  onChangeMode: (mode: TimerMode) => void;
  onSetCountdownDuration: (seconds: number) => void;
  onStart: () => void;
  onPause: () => void;
  onStop: () => Promise<void> | void;
  onCompleteItem?: () => Promise<void> | void;
  canCompleteItem?: boolean;
  onDiscard: () => void;
  onSkipPomodoroPhase: () => void;
  onOpenTimerTab: () => void;
  onCloseBar: () => void;
}

export const ActiveFocusBar: React.FC<ActiveFocusBarProps> = ({
  visible,
  isMinimized,
  activeItem,
  mode,
  pomodoroPhase,
  pomodoroCycle,
  cyclesBeforeLongBreak,
  countdownTargetSeconds,
  displaySeconds,
  elapsedSeconds,
  isRunning,
  isSaving,
  onToggleMinimize,
  onChangeMode,
  onSetCountdownDuration,
  onStart,
  onPause,
  onStop,
  onCompleteItem,
  canCompleteItem = false,
  onDiscard,
  onSkipPomodoroPhase,
  onOpenTimerTab,
  onCloseBar,
}) => {
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const isBreakPhase = mode === 'pomodoro' && pomodoroPhase !== 'focus';
  const hasElapsed = elapsedSeconds > 0;
  const hasActiveClock = isRunning || hasElapsed;

  useEffect(() => {
    if (!visible || !hasActiveClock) {
      setShowCloseConfirm(false);
    }
  }, [visible, hasActiveClock]);

  useEscapeKey(showCloseConfirm, () => setShowCloseConfirm(false));

  if (!visible || (!activeItem && !isBreakPhase)) {
    return null;
  }

  const countdownMinutes = Math.max(1, Math.round(countdownTargetSeconds / 60));

  const modeBadgeLabel =
    mode === 'pomodoro'
      ? pomodoroPhase === 'focus'
        ? `Pomodoro · ${pomodoroCycle}/${cyclesBeforeLongBreak}`
        : pomodoroPhase === 'shortBreak'
          ? 'Short Break'
          : 'Long Break'
      : mode === 'countdown'
        ? `Countdown · ${countdownMinutes}m`
        : 'Stopwatch';

  const modeBadgeStyle =
    'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08]';

  const displayTitle = isBreakPhase
    ? pomodoroPhase === 'shortBreak'
      ? 'Short Break'
      : 'Long Break'
    : activeItem?.title || 'Focus Session';

  const handleRequestClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasActiveClock) {
      onCloseBar();
      return;
    }
    setShowCloseConfirm((cur) => !cur);
  };

  const handleStopLogAndClose = async () => {
    await onStop();
    setShowCloseConfirm(false);
    onCloseBar();
  };

  const handleDiscardAndClose = () => {
    onDiscard();
    setShowCloseConfirm(false);
    onCloseBar();
  };

  const renderInlineCloseNotice = () => {
    if (!showCloseConfirm) return null;

    const statusText = isRunning
      ? `Timer is currently running (${formatHMS(elapsedSeconds)} elapsed)`
      : `Timer is paused (${formatHMS(elapsedSeconds)} elapsed)`;

    return (
      <div
        role="region"
        aria-label="Close focus bar options"
        className="mb-2 rounded-xl border border-slate-200/90 dark:border-white/[0.1] bg-white/98 dark:bg-[#1A1E27]/98 backdrop-blur-md shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            <span>{statusText}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Closing stops or discards this session. Minimize to keep the clock running out of the way.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isBreakPhase && (
            <button
              type="button"
              onClick={handleStopLogAndClose}
              disabled={isSaving}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSaving ? 'Stopping...' : 'Stop, Log & Close'}
            </button>
          )}
          <button
            type="button"
            onClick={handleDiscardAndClose}
            disabled={isSaving}
            className="min-h-[34px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs font-medium transition-colors whitespace-nowrap"
          >
            Discard & Close
          </button>
          {!isMinimized && (
            <button
              type="button"
              onClick={() => {
                setShowCloseConfirm(false);
                onToggleMinimize();
              }}
              className="min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors whitespace-nowrap"
            >
              Minimize Instead
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCloseConfirm(false)}
            className="min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
          >
            Keep Open
          </button>
        </div>
      </div>
    );
  };

  if (isMinimized) {
    return (
      <div
        role="region"
        aria-label="Minimized Focus Pill"
        className="fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] flex flex-col items-end"
      >
        {showCloseConfirm && <div className="w-full max-w-md">{renderInlineCloseNotice()}</div>}

        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-md border border-slate-200/90 dark:border-white/[0.1] shadow-[0_8px_28px_rgba(0,0,0,0.28)]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isRunning
                ? 'bg-emerald-500 animate-pulse'
                : hasElapsed
                  ? 'bg-amber-500'
                  : 'bg-slate-400'
            }`}
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onOpenTimerTab}
            className="text-xs font-medium text-slate-800 dark:text-slate-100 max-w-[140px] truncate hover:text-blue-500 transition-colors"
            title={displayTitle}
          >
            {displayTitle}
          </button>

          <button
            type="button"
            onClick={onOpenTimerTab}
            className="font-mono tabular-nums text-sm font-semibold text-blue-600 dark:text-blue-400 px-1"
            title="Open Focus Timer Studio"
          >
            {formatHMS(displaySeconds)}
          </button>

          {!isRunning ? (
            <button
              type="button"
              onClick={onStart}
              disabled={isSaving}
              aria-label={hasElapsed ? 'Resume timer' : 'Start timer'}
              title={hasElapsed ? 'Resume' : 'Start'}
              className="p-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              disabled={isSaving}
              aria-label="Pause timer"
              title="Pause"
              className="p-1.5 rounded-full bg-slate-100 dark:bg-[#242936] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1] hover:bg-slate-200 dark:hover:bg-[#2C3242] transition-colors"
            >
              <Pause className="w-3 h-3" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMinimize}
            aria-label="Expand focus bar"
            title="Expand Focus Bar"
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close focus bar"
            title="Close Focus Bar"
            className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Active Focus Bar"
      className="fixed bottom-0 inset-x-0 z-40"
    >
      {showCloseConfirm && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6">{renderInlineCloseNotice()}</div>
      )}

      <div className="bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/[0.08] shadow-[0_-8px_28px_rgba(0,0,0,0.22)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          {/* Left: Live status, Mode Badge, Task Name */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 basis-[200px]">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isRunning
                  ? 'bg-emerald-500 animate-pulse'
                  : hasElapsed
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
              }`}
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border leading-none ${modeBadgeStyle}`}
                >
                  {modeBadgeLabel}
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {isRunning ? 'Tracking live' : hasElapsed ? 'Paused' : 'Ready'}
                  {activeItem?.projectLabel ? ` · ${activeItem.projectLabel}` : ''}
                </span>
              </div>
              <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {displayTitle}
              </p>
            </div>
          </div>

          {/* Center: Mode Switcher + Countdown Custom Duration */}
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-100 dark:bg-[#111318] border border-slate-200/80 dark:border-white/[0.07] max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => onChangeMode('pomodoro')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[30px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'pomodoro'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                <span>Pomodoro</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('countdown')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[30px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'countdown'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Hourglass className="w-3 h-3" aria-hidden="true" />
                <span>Countdown</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('stopwatch')}
                className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[30px] sm:min-h-[32px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'stopwatch'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Timer className="w-3 h-3" aria-hidden="true" />
                <span>Stopwatch</span>
              </button>
            </div>

            {mode === 'countdown' && !isBreakPhase && (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={480}
                  aria-label="Custom countdown minutes"
                  value={countdownMinutes}
                  onChange={(e) => {
                    const mins = Math.max(1, Math.min(480, Number(e.target.value) || 1));
                    onSetCountdownDuration(mins * 60);
                  }}
                  className="w-14 min-h-[34px] px-2 py-1 text-xs font-mono tabular-nums text-center rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">min</span>
              </div>
            )}
          </div>

          {/* Right: Live Clock, Pause/Resume, Stop & Log, Minimize, Expand, Close */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={onOpenTimerTab}
              title="Open Focus Timer Studio"
              className="font-mono tabular-nums text-lg sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-400 transition-colors px-1.5 sm:px-2"
            >
              {formatHMS(displaySeconds)}
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2">
            {!isRunning ? (
              <button
                type="button"
                onClick={onStart}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{hasElapsed ? 'Resume' : 'Start'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onPause}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-[#242936] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.08] hover:bg-slate-200 dark:hover:bg-[#2C3242] text-xs font-medium whitespace-nowrap transition-colors"
              >
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </button>
            )}

            {!isBreakPhase && (isRunning || hasElapsed) && (
              <button
                type="button"
                onClick={onStop}
                disabled={isSaving || elapsedSeconds < 1}
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 text-xs font-medium whitespace-nowrap transition-colors"
              >
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>{isSaving ? 'Logging...' : 'Stop & Log'}</span>
              </button>
            )}

            {!isBreakPhase && activeItem && canCompleteItem && onCompleteItem && (
              <button
                type="button"
                onClick={onCompleteItem}
                disabled={isSaving}
                title="Log elapsed time and mark item completed"
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 text-xs font-medium whitespace-nowrap transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Done</span>
              </button>
            )}

            {isBreakPhase && (
              <button
                type="button"
                onClick={onSkipPomodoroPhase}
                className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Skip</span>
              </button>
            )}

            {!isRunning && hasElapsed && !isBreakPhase && (
              <button
                type="button"
                onClick={onDiscard}
                disabled={isSaving}
                aria-label="Discard session"
                title="Reset timer"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowCloseConfirm(false);
                onToggleMinimize();
              }}
              aria-label="Minimize focus bar"
              title="Minimize to compact pill (keeps timer running)"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
            >
              <Minimize2 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenTimerTab}
              aria-label="Open full timer view"
              title="Expand Timer View"
              className="p-2 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hidden sm:inline-flex"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Close focus bar"
              title={hasActiveClock ? 'Stop or discard and close Focus Bar' : 'Hide Focus Bar'}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
