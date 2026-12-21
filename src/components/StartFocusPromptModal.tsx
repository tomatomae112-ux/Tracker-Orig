import React, { useEffect, useState } from 'react';
import { Flame, Hourglass, Play, Timer, X } from 'lucide-react';
import { FocusItem, PomodoroSettings, TimerMode } from '../types';
import { useEscapeKey } from '../utils/time';

interface StartFocusPromptModalProps {
  pendingItem: FocusItem | null;
  defaultMode: TimerMode;
  pomodoroSettings: PomodoroSettings;
  defaultCountdownSeconds: number;
  onConfirm: (item: FocusItem, mode: TimerMode, countdownSeconds?: number) => void;
  onCancel: () => void;
}

export const StartFocusPromptModal: React.FC<StartFocusPromptModalProps> = ({
  pendingItem,
  defaultMode,
  pomodoroSettings,
  defaultCountdownSeconds,
  onConfirm,
  onCancel,
}) => {
  const [selectedMode, setSelectedMode] = useState<TimerMode>(defaultMode);
  const [countdownMins, setCountdownMins] = useState<number>(
    Math.max(1, Math.round(defaultCountdownSeconds / 60)),
  );

  useEscapeKey(Boolean(pendingItem), onCancel);

  useEffect(() => {
    if (!pendingItem) return;
    setSelectedMode(defaultMode);
    if (pendingItem.plannedDurationMin && pendingItem.plannedDurationMin > 0) {
      setCountdownMins(Math.round(pendingItem.plannedDurationMin));
    } else {
      setCountdownMins(Math.max(1, Math.round(defaultCountdownSeconds / 60)));
    }
  }, [pendingItem, defaultMode, defaultCountdownSeconds]);

  if (!pendingItem) return null;

  const modes: Array<{
    id: TimerMode;
    label: string;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'pomodoro',
      label: 'Pomodoro',
      subtitle: `${pomodoroSettings.focusMinutes}m focus / ${pomodoroSettings.shortBreakMinutes}m break`,
      icon: Flame,
    },
    {
      id: 'countdown',
      label: 'Countdown',
      subtitle:
        pendingItem.plannedDurationMin && pendingItem.plannedDurationMin > 0
          ? `Planned: ${Math.round(pendingItem.plannedDurationMin)}m`
          : 'Set a target duration',
      icon: Hourglass,
    },
    {
      id: 'stopwatch',
      label: 'Stopwatch',
      subtitle: 'Count up freely until you stop',
      icon: Timer,
    },
  ];

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    const safeCountdownSec = Math.max(60, Math.round(countdownMins) * 60);
    onConfirm(
      pendingItem,
      selectedMode,
      selectedMode === 'countdown' ? safeCountdownSec : undefined,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="start-focus-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/[0.08] dark:bg-[#171A21]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
          <div className="min-w-0">
            <h3
              id="start-focus-modal-title"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Choose timer type
            </h3>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {pendingItem.title} · {pendingItem.projectLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel focus start"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleStart} className="space-y-4 p-5">
          <div className="space-y-2">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                    active
                      ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-200 dark:hover:border-white/[0.18]'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200/80 text-slate-500 dark:bg-[#1D212B] dark:text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{m.label}</p>
                    <p className="text-xs opacity-75">{m.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMode === 'countdown' && (
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.07] dark:bg-[#111318]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Duration (minutes)
                </label>
                <div className="flex items-center gap-1.5">
                  {[15, 30, 45, 60].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCountdownMins(preset)}
                      className={`rounded-md px-2 py-1 text-[11px] font-mono font-medium transition-colors ${
                        countdownMins === preset
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200/70 text-slate-600 hover:bg-slate-300 dark:bg-[#1D212B] dark:text-slate-300 dark:hover:bg-[#242936]'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                  {pendingItem.plannedDurationMin &&
                    ![15, 30, 45, 60].includes(Math.round(pendingItem.plannedDurationMin)) && (
                      <button
                        type="button"
                        onClick={() => setCountdownMins(Math.round(pendingItem.plannedDurationMin!))}
                        className={`rounded-md px-2 py-1 text-[11px] font-mono font-medium transition-colors ${
                          countdownMins === Math.round(pendingItem.plannedDurationMin)
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        }`}
                      >
                        {Math.round(pendingItem.plannedDurationMin)}m
                      </button>
                    )}
                </div>
              </div>
              <input
                type="number"
                min={1}
                max={480}
                value={countdownMins}
                onChange={(e) => setCountdownMins(Math.max(1, Number(e.target.value) || 1))}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-white/[0.08] dark:bg-[#171A21] dark:text-slate-100"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.05]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Start Focus
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
