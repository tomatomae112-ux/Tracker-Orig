import React, { useState } from 'react';
import { ArrowRight, Check, Flame, Plus, X } from 'lucide-react';
import {
  Habit,
  HabitColor,
  HabitFrequency,
  HabitTimeOfDay,
  HabitType,
  HabitRoutineSlot,
} from '../types';
import {
  HABIT_COLORS,
  HabitIconGlyph,
  getHabitColorHex,
  getHabitColorTextClass,
} from '../utils/habitStyle';
import {
  formatClockTime12h,
  formatHabitScheduleLabel,
  formatTimeShort,
  getHabitDayStatus,
  getHabitSlotCompletedAt,
  getHabitSlotStreaks,
  getHabitStreaks,
  getLocalTodayYmd,
  getManilaParts,
  getMondayOfWeek,
  isHabitScheduledOnDate,
  makeManilaDate,
  toLocalYmd,
} from '../utils/time';

export interface HabitCreatePayload {
  title: string;
  accent: HabitColor;
  icon?: string;
  frequency: HabitFrequency;
  daysOfWeek?: number[];
  timesPerWeek?: number;
  specificDates?: string[];
  timeOfDay?: HabitTimeOfDay;
  scheduledTime?: string;
  routineSlots?: HabitRoutineSlot[];
  habitType?: HabitType;
  targetValue?: number;
  unit?: string;
}

interface QuickHabitsCardProps {
  habits: Habit[];
  habitsCalendarLabel: string | null;
  onToggleHabitToday: (habitId: string, ymd: string) => void;
  onToggleHabitSlot?: (habitId: string, ymd: string, slotId: string) => void;
  onLogHabitValue: (habitId: string, ymd: string, value: number) => void;
  onQuickAddHabit: (input: HabitCreatePayload) => void;
  onOpenHabitsTab: () => void;
}

export const HabitCircleGlyph: React.FC<{
  status: 'none' | 'partial' | 'complete';
  accent: HabitColor | string;
  size?: number;
  dashed?: boolean;
  ratio?: number;
}> = ({ status, accent, size = 20, dashed = false, ratio = 0.5 }) => {
  const color = getHabitColorHex(accent);

  if (status === 'complete') {
    return (
      <span
        style={{ width: size, height: size, backgroundColor: color, borderColor: color }}
        className="rounded-full border-2 inline-flex items-center justify-center text-white shrink-0 transition-colors"
      >
        <Check className="w-3 h-3 stroke-[3]" />
      </span>
    );
  }

  if (status === 'partial') {
    const safeRatio = Math.max(0.15, Math.min(0.88, ratio || 0.5));
    const r = 7.5;
    const circumference = 2 * Math.PI * r;
    const dash = circumference * safeRatio;

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        className="shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="10"
          cy="10"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeOpacity="0.22"
        />
        <circle
          cx="10"
          cy="10"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          transform="rotate(-90 10 10)"
        />
        <circle cx="10" cy="10" r="2.2" fill={color} fillOpacity="0.85" />
      </svg>
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderColor: dashed ? `${color}40` : `${color}80`,
        borderStyle: dashed ? 'dashed' : 'solid',
      }}
      className="rounded-full border-2 bg-transparent inline-block shrink-0 transition-colors"
    />
  );
};

export const QuickHabitsCard: React.FC<QuickHabitsCardProps> = ({
  habits,
  habitsCalendarLabel,
  onToggleHabitToday,
  onToggleHabitSlot,
  onLogHabitValue,
  onQuickAddHabit,
  onOpenHabitsTab,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAccent, setNewAccent] = useState<HabitColor>('emerald');
  const [newType, setNewType] = useState<HabitType>('boolean');
  const [newTarget, setNewTarget] = useState('8');
  const [newUnit, setNewUnit] = useState('hours');

  const [loggingHabitId, setLoggingHabitId] = useState<string | null>(null);
  const [logInputValue, setLogInputValue] = useState('');

  const todayYmd = getLocalTodayYmd();
  const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h, todayYmd));
  const doneCount = scheduledToday.filter(
    (h) => getHabitDayStatus(h, todayYmd).status === 'complete',
  ).length;

  const weekMonday = getMondayOfWeek(new Date());
  const weekMondayParts = getManilaParts(weekMonday);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = makeManilaDate(weekMondayParts.year, weekMondayParts.month, weekMondayParts.day + i);
    return {
      ymd: toLocalYmd(d),
      short: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i],
    };
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onQuickAddHabit({
      title: trimmed,
      accent: newAccent,
      icon: 'sparkles',
      frequency: 'daily',
      habitType: newType,
      targetValue: newType === 'measurable' ? Math.max(1, Number(newTarget) || 1) : undefined,
      unit: newType === 'measurable' ? newUnit.trim() || 'units' : undefined,
    });
    setNewTitle('');
    setNewType('boolean');
    setShowAdd(false);
  };

  return (
    <section
      aria-label="Daily Habits Quick Check"
      className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Flame className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Daily Habits
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {doneCount}/{scheduledToday.length} today
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={onOpenHabitsTab}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            <span>All Habits</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="px-5 py-3.5 bg-slate-50/70 dark:bg-[#13161D] border-b border-slate-200/80 dark:border-white/[0.07] space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New habit..."
              autoFocus
              className="flex-1 min-w-[140px] min-h-[38px] px-3 py-1.5 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <select
              aria-label="Habit type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as HabitType)}
              className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-800 dark:text-slate-200"
            >
              <option value="boolean">Check-off</option>
              <option value="measurable">Measurable Target</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {HABIT_COLORS.map((c) => {
              const selected = newAccent === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setNewAccent(c.id)}
                  title={c.label}
                  aria-label={`Color ${c.label}`}
                  style={{ backgroundColor: c.hex }}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-[#13161D] scale-110'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>

          {newType === 'measurable' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                step="any"
                aria-label="Target amount"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="w-20 min-h-[36px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 tabular-nums"
              />
              <input
                type="text"
                aria-label="Unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="hours, mins, pages"
                className="flex-1 min-w-[100px] min-h-[36px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-[34px] px-3 py-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="min-h-[34px] px-3.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {habits.length === 0 ? (
        <div className="px-5 py-7 text-center text-sm text-slate-500 dark:text-slate-400">
          No habits yet
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
          {habits.map((habit) => {
            const dayInfo = getHabitDayStatus(habit, todayYmd);
            const streaks = getHabitStreaks(habit);
            const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
            const isLogging = loggingHabitId === habit.id;
            const slots = !isMeasurable && habit.routineSlots ? habit.routineSlots : [];
            const hasMultiSlots = slots.length > 1;
            const isScheduledToday = isHabitScheduledOnDate(habit, todayYmd);
            const colorHex = getHabitColorHex(habit.accent);
            const completedClock =
              dayInfo.status === 'complete' && dayInfo.entry?.completedAt
                ? formatTimeShort(dayInfo.entry.completedAt)
                : null;

            return (
              <div
                key={habit.id}
                className={`px-5 py-3 space-y-2 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors ${
                  !isScheduledToday && dayInfo.status === 'none' ? 'opacity-65' : ''
                }`}
              >
                <div className="min-h-[32px] flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isMeasurable) {
                        if (isLogging) {
                          setLoggingHabitId(null);
                        } else {
                          setLoggingHabitId(habit.id);
                          setLogInputValue(String(dayInfo.value || ''));
                        }
                      } else {
                        onToggleHabitToday(habit.id, todayYmd);
                      }
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left py-1"
                  >
                    <HabitCircleGlyph
                      status={dayInfo.status}
                      accent={habit.accent}
                      ratio={dayInfo.ratio}
                      size={20}
                      dashed={!isScheduledToday}
                    />
                    <HabitIconGlyph
                      name={habit.icon}
                      className="w-4 h-4 shrink-0"
                      style={{ color: colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p
                          className={`text-sm truncate ${
                            dayInfo.status === 'complete'
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'font-medium text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {habit.title}
                        </p>
                        {dayInfo.status === 'partial' && (
                          <span
                            style={{ color: colorHex, borderColor: `${colorHex}55`, backgroundColor: `${colorHex}15` }}
                            className="px-1.5 py-0.5 rounded border text-[10px] font-mono tabular-nums font-semibold shrink-0"
                          >
                            {dayInfo.value}/{dayInfo.target}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        {isMeasurable ? (
                          <>
                            {dayInfo.value} / {dayInfo.target} {habit.unit || ''}
                            {dayInfo.status === 'partial' ? ' · Partial progress' : ''}
                            {completedClock ? ` · Done ${completedClock}` : ''}
                          </>
                        ) : hasMultiSlots ? (
                          <>
                            {dayInfo.value}/{dayInfo.target} routines today ·{' '}
                            {formatHabitScheduleLabel(habit)}
                          </>
                        ) : !isScheduledToday ? (
                          <>
                            Rest day · {formatHabitScheduleLabel(habit)}
                            {completedClock ? ` · Done ${completedClock}` : ''}
                          </>
                        ) : (
                          <>
                            {formatHabitScheduleLabel(habit)}
                            {completedClock ? ` · Done ${completedClock}` : ''}
                          </>
                        )}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="hidden sm:flex items-center gap-1" aria-label="This week">
                      {weekDays.map((wd) => {
                        const st = getHabitDayStatus(habit, wd.ymd).status;
                        return (
                          <span
                            key={wd.ymd}
                            title={`${wd.ymd}: ${st}`}
                            style={{
                              backgroundColor:
                                st === 'complete'
                                  ? colorHex
                                  : st === 'partial'
                                    ? `${colorHex}55`
                                    : undefined,
                              borderColor: st === 'partial' ? colorHex : undefined,
                            }}
                            className={`w-2 h-2 rounded-full ${
                              st === 'none'
                                ? 'bg-slate-200 dark:bg-white/[0.1]'
                                : st === 'partial'
                                  ? 'border'
                                  : ''
                            }`}
                          />
                        );
                      })}
                    </div>

                    <span
                      className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${getHabitColorTextClass(
                        habit.accent,
                      )}`}
                      title={streaks.isHot ? 'Hot streak (3+ days)' : 'Current overall streak'}
                    >
                      <Flame
                        className={`w-3 h-3 ${streaks.isHot ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      {streaks.currentStreak}d
                    </span>
                  </div>
                </div>

                {hasMultiSlots && onToggleHabitSlot && (
                  <div className="pl-8 flex flex-wrap items-center gap-1.5">
                    {slots.map((slot) => {
                      const done = dayInfo.completedSlotIds.includes(slot.id);
                      const slotStreak = getHabitSlotStreaks(habit, slot.id);
                      const slotDoneAt = done
                        ? getHabitSlotCompletedAt(habit, todayYmd, slot.id)
                        : undefined;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onToggleHabitSlot(habit.id, todayYmd, slot.id)}
                          title={
                            slotDoneAt
                              ? `${slot.label}: Done at ${formatTimeShort(slotDoneAt)}`
                              : slot.scheduledTime
                                ? `${slot.label} (${formatClockTime12h(slot.scheduledTime)})`
                                : slot.label
                          }
                          style={
                            done
                              ? { backgroundColor: `${colorHex}20`, borderColor: `${colorHex}70`, color: colorHex }
                              : undefined
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                            done
                              ? ''
                              : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <Check className={`w-3 h-3 ${done ? 'opacity-100' : 'opacity-30'}`} />
                          <span>{slot.label}</span>
                          {slot.scheduledTime && (
                            <span className="opacity-70 font-mono">
                              {formatClockTime12h(slot.scheduledTime)}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono tabular-nums ${
                              slotStreak.isHot
                                ? 'text-amber-500 font-semibold'
                                : 'opacity-70'
                            }`}
                          >
                            {slotStreak.isHot && <Flame className="w-2.5 h-2.5 fill-current" />}
                            {slotStreak.currentStreak}d
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {isMeasurable && isLogging && (
                  <div className="pl-8 flex flex-wrap items-center gap-1.5 pt-1">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={logInputValue}
                      onChange={(e) => setLogInputValue(e.target.value)}
                      placeholder={`0–${dayInfo.target}`}
                      className="w-20 min-h-[34px] px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111318] text-slate-900 dark:text-white tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = Math.max(0, Number(logInputValue) || 0);
                        onLogHabitValue(habit.id, todayYmd, val);
                        setLoggingHabitId(null);
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLogHabitValue(habit.id, todayYmd, dayInfo.target);
                        setLoggingHabitId(null);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-medium"
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoggingHabitId(null)}
                      aria-label="Close quick log"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {habitsCalendarLabel && (
        <div className="px-5 py-2.5 border-t border-slate-100 dark:border-white/[0.05] text-[11px] text-slate-500 dark:text-slate-400">
          Syncing 100% completions to{' '}
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {habitsCalendarLabel}
          </span>
        </div>
      )}
    </section>
  );
};
