import { useEffect } from 'react';
import {
  EisenhowerQuadrant,
  Habit,
  HabitCompletionEntry,
  HabitLogEntry,
  HabitRoutineSlot,
  HabitTimeOfDay,
  ProjectTask,
} from '../types';

export function useEscapeKey(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatHoursMinutes(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (safe > 0 && totalMinutes === 0) {
    return `0h 0m (${safe}s)`;
  }
  return `${hours}h ${minutes}m`;
}

export function formatHoursMinutesLong(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hrLabel = hours === 1 ? 'hr' : 'hrs';
  const minLabel = minutes === 1 ? 'min' : 'mins';
  if (safe > 0 && totalMinutes === 0) {
    return `0 hrs 0 mins (${safe} sec)`;
  }
  return `${hours} ${hrLabel} ${minutes} ${minLabel}`;
}

export const APP_TIME_ZONE = 'Asia/Manila';
export const APP_LOCALE = 'en-PH';

export interface ManilaParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dayOfWeek: number;
}

const manilaPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function parseManilaLocalInput(value: string): Date {
  const trimmed = value.trim();
  const dtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (dtMatch) {
    const [, y, m, d, hh, mm, ss] = dtMatch;
    return makeManilaDate(
      Number(y),
      Number(m),
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss ?? 0),
    );
  }
  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return makeManilaDate(Number(y), Number(m), Number(d), 0, 0, 0);
  }
  return new Date(trimmed);
}

export function getManilaParts(input: Date | string): ManilaParts {
  const date = typeof input === 'string' ? parseManilaLocalInput(input) : input;
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = manilaPartsFormatter.formatToParts(safeDate);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, hour, minute, second, dayOfWeek };
}

export function makeManilaDate(
  year: number,
  month1to12: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  return new Date(Date.UTC(year, month1to12 - 1, day, hour - 8, minute, second));
}

export function formatManilaOffsetIso(input: Date | string): string {
  const date = typeof input === 'string' ? parseManilaLocalInput(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const p = getManilaParts(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(p.year).padStart(4, '0')}-${pad(p.month)}-${pad(p.day)}T${pad(
    p.hour,
  )}:${pad(p.minute)}:${pad(p.second)}+08:00`;
}

export function formatManilaDate(
  input: Date | string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(APP_LOCALE, {
    ...options,
    timeZone: APP_TIME_ZONE,
  }).format(date);
}

export function formatTimeShort(isoOrDate: string | Date): string {
  return formatManilaDate(isoOrDate, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const ymd = toLocalYmd(date);
  if (ymd === getLocalTodayYmd()) {
    return 'Today';
  }
  if (ymd === getLocalOffsetYmd(-1)) {
    return 'Yesterday';
  }
  return formatManilaDate(date, { month: 'short', day: 'numeric' });
}

export function formatLocalDateTime(isoString: string): string {
  return formatManilaDate(isoString, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toLocalDateTimeInputValue(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const p = getManilaParts(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(p.year).padStart(4, '0')}-${pad(p.month)}-${pad(p.day)}T${pad(
    p.hour,
  )}:${pad(p.minute)}`;
}

export function toLocalYmd(date: Date): string {
  const p = getManilaParts(date);
  const m = String(p.month).padStart(2, '0');
  const d = String(p.day).padStart(2, '0');
  return `${String(p.year).padStart(4, '0')}-${m}-${d}`;
}

export function addDaysToYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return toLocalYmd(makeManilaDate(y, m, d + deltaDays));
}

export function getMondayOfWeek(date: Date): Date {
  const p = getManilaParts(date);
  const diff = p.dayOfWeek === 0 ? -6 : 1 - p.dayOfWeek;
  return makeManilaDate(p.year, p.month, p.day + diff);
}

export function isTodayLocal(isoString: string): boolean {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return false;
  return toLocalYmd(date) === getLocalTodayYmd();
}

export function getLocalTodayYmd(): string {
  return toLocalYmd(new Date());
}

export function getLocalOffsetYmd(daysOffset: number): string {
  const p = getManilaParts(new Date());
  return toLocalYmd(makeManilaDate(p.year, p.month, p.day + daysOffset));
}

export function getYmdFromIso(isoOrYmd?: string): string | undefined {
  if (!isoOrYmd) return undefined;
  if (isoOrYmd.includes('T') && !isoOrYmd.endsWith('T00:00:00.000Z')) {
    const parsed = new Date(isoOrYmd);
    if (!Number.isNaN(parsed.getTime())) {
      return toLocalYmd(parsed);
    }
  }
  const match = isoOrYmd.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : undefined;
}

export function toGoogleTaskDueIso(ymd?: string): string | undefined {
  if (!ymd) return undefined;
  return `${ymd}T00:00:00.000Z`;
}

export function formatDueYmd(ymd?: string): string {
  if (!ymd) return '';
  const today = getLocalTodayYmd();
  if (ymd === today) return 'Today';
  if (ymd === getLocalOffsetYmd(1)) return 'Tomorrow';
  if (ymd === getLocalOffsetYmd(-1)) return 'Yesterday';

  const [y, m, d] = ymd.split('-').map(Number);
  return formatManilaDate(makeManilaDate(y, m, d, 12, 0, 0), {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDayHeadingFromYmd(ymd: string): string {
  const label = formatDueYmd(ymd);
  const [y, m, d] = ymd.split('-').map(Number);
  const formatted = formatManilaDate(makeManilaDate(y, m, d, 12, 0, 0), {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (label === 'Today' || label === 'Tomorrow' || label === 'Yesterday') {
    return `${label} · ${formatted}`;
  }
  return formatted;
}

export function getCountdownParts(targetIso: string, nowMs: number = Date.now()): {
  isCompleted: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
} {
  const targetMs = new Date(targetIso).getTime();
  const diffMs = targetMs - nowMs;
  if (Number.isNaN(targetMs) || diffMs <= 0) {
    return { isCompleted: true, days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / (60 * 60 * 24));
  const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { isCompleted: false, days, hours, minutes, seconds, totalSeconds };
}

const SHORT_WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function isHabitScheduledOnDate(habit: Habit, ymd: string): boolean {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return true;
  const dayOfWeek = getManilaParts(makeManilaDate(y, m, d, 12, 0, 0)).dayOfWeek;

  if (habit.frequency === 'weekdays') {
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }
  if (habit.frequency === 'specific_days') {
    const allowed = habit.daysOfWeek && habit.daysOfWeek.length > 0 ? habit.daysOfWeek : [1, 2, 3, 4, 5];
    return allowed.includes(dayOfWeek);
  }
  if (habit.frequency === 'specific_dates') {
    const dates = habit.specificDates || [];
    return dates.includes(ymd);
  }
  return true;
}

export function formatHabitScheduleLabel(habit: Habit): string {
  let base = 'Daily';
  if (habit.frequency === 'weekdays') {
    base = 'Weekdays';
  } else if (habit.frequency === 'weekly') {
    base = 'Weekly';
  } else if (habit.frequency === 'specific_days') {
    const days = [...(habit.daysOfWeek || [1, 2, 3, 4, 5])].sort((a, b) => {
      const orderA = a === 0 ? 7 : a;
      const orderB = b === 0 ? 7 : b;
      return orderA - orderB;
    });
    base = days.map((d) => SHORT_WEEKDAY_NAMES[d]).join(', ');
  } else if (habit.frequency === 'times_per_week') {
    base = `${Math.max(1, Math.min(7, habit.timesPerWeek || 3))}x / week`;
  } else if (habit.frequency === 'specific_dates') {
    const count = habit.specificDates?.length || 0;
    base = count === 1 ? '1 specific date' : `${count} specific dates`;
  }

  const slotCount = habit.routineSlots?.length || 0;
  if (slotCount > 1) {
    return `${base} · ${slotCount} routines`;
  }
  if (slotCount === 1) {
    const slot = habit.routineSlots![0];
    return `${base} · ${slot.scheduledTime || slot.label}`;
  }
  if (habit.scheduledTime) {
    return `${base} · ${habit.scheduledTime}`;
  }
  if (habit.timeOfDay && habit.timeOfDay !== 'anytime') {
    const capitalized = habit.timeOfDay.charAt(0).toUpperCase() + habit.timeOfDay.slice(1);
    return `${base} · ${capitalized}`;
  }
  return base;
}

export function getHabitDayStatus(
  habit: Habit,
  ymd: string,
): {
  status: 'none' | 'partial' | 'complete';
  value: number;
  target: number;
  ratio: number;
  completedSlotIds: string[];
  entry?: HabitCompletionEntry;
} {
  const entry = habit.completions[ymd];
  const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
  const slots = habit.routineSlots || [];
  const hasMultipleSlots = !isMeasurable && slots.length > 0;
  const target = isMeasurable
    ? (habit.targetValue as number)
    : hasMultipleSlots
      ? slots.length
      : 1;

  if (!entry) {
    return { status: 'none', value: 0, target, ratio: 0, completedSlotIds: [] };
  }

  const validSlotIds = Array.isArray(entry.slotIds)
    ? entry.slotIds.filter((id) => slots.some((s) => s.id === id))
    : [];

  let val = 0;
  if (hasMultipleSlots) {
    if (Array.isArray(entry.slotIds)) {
      val = validSlotIds.length;
    } else if (typeof entry.value === 'number') {
      val = entry.value;
    } else {
      val = target;
    }
  } else {
    val = typeof entry.value === 'number' ? entry.value : isMeasurable ? target : 1;
  }

  const effectiveCompletedSlots =
    slots.length > 0 && validSlotIds.length === 0 && val >= target
      ? slots.map((s) => s.id)
      : validSlotIds;

  if (val <= 0) {
    return {
      status: 'none',
      value: 0,
      target,
      ratio: 0,
      completedSlotIds: effectiveCompletedSlots,
      entry,
    };
  }
  const ratio = Math.min(1, val / target);
  if (val < target) {
    return {
      status: 'partial',
      value: val,
      target,
      ratio,
      completedSlotIds: effectiveCompletedSlots,
      entry,
    };
  }
  return {
    status: 'complete',
    value: val,
    target,
    ratio: 1,
    completedSlotIds: effectiveCompletedSlots,
    entry,
  };
}

export const HOT_STREAK_THRESHOLD = 3;

export function formatClockTime12h(hhmm?: string): string {
  if (!hhmm || !/^\d{2}:\d{2}/.test(hhmm)) return hhmm || '';
  const [hh, mm] = hhmm.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function getHabitSlotCompletedAt(
  habit: Habit,
  ymd: string,
  slotId?: string,
): string | undefined {
  const entry = habit.completions[ymd];
  if (!entry) return undefined;
  if (slotId) {
    if (entry.slotCompletions?.[slotId]?.completedAt) {
      return entry.slotCompletions[slotId].completedAt;
    }
    const dayStatus = getHabitDayStatus(habit, ymd);
    if (dayStatus.completedSlotIds.includes(slotId)) {
      return entry.completedAt;
    }
    return undefined;
  }
  return entry.completedAt;
}

function computeStreakFromCompletedDates(
  habit: Habit,
  completedDatesInput: string[],
): {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  isHot: boolean;
} {
  const completedDates = [...completedDatesInput].sort();
  if (completedDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0, totalCompletions: 0, isHot: false };
  }

  const completedSet = new Set(completedDates);
  const today = getLocalTodayYmd();
  const yesterday = getLocalOffsetYmd(-1);

  if (habit.frequency === 'weekly' || habit.frequency === 'times_per_week') {
    const weeklyTarget =
      habit.frequency === 'weekly' ? 1 : Math.max(1, Math.min(7, habit.timesPerWeek || 3));
    const weekCounts = new Map<string, number>();
    for (const ymd of completedDates) {
      const [y, m, d] = ymd.split('-').map(Number);
      const monYmd = toLocalYmd(getMondayOfWeek(makeManilaDate(y, m, d, 12, 0, 0)));
      weekCounts.set(monYmd, (weekCounts.get(monYmd) || 0) + 1);
    }

    const thisWeekMon = toLocalYmd(getMondayOfWeek(new Date()));
    const prevWeekMon = addDaysToYmd(thisWeekMon, -7);
    let cursorWeek =
      (weekCounts.get(thisWeekMon) || 0) >= weeklyTarget
        ? thisWeekMon
        : (weekCounts.get(prevWeekMon) || 0) >= weeklyTarget
          ? prevWeekMon
          : '';
    let current = 0;
    while (cursorWeek && (weekCounts.get(cursorWeek) || 0) >= weeklyTarget) {
      current += weekCounts.get(cursorWeek) || 0;
      cursorWeek = addDaysToYmd(cursorWeek, -7);
    }

    const sortedWeeks = Array.from(weekCounts.keys()).sort();
    let best = 0;
    let running = 0;
    let lastQualifyingWeek = '';
    for (const wk of sortedWeeks) {
      const count = weekCounts.get(wk) || 0;
      if (count >= weeklyTarget) {
        if (lastQualifyingWeek && wk === addDaysToYmd(lastQualifyingWeek, 7)) {
          running += count;
        } else {
          running = count;
        }
        lastQualifyingWeek = wk;
        if (running > best) best = running;
      } else {
        running = 0;
        lastQualifyingWeek = '';
      }
    }

    return {
      currentStreak: current,
      bestStreak: Math.max(best, current),
      totalCompletions: completedDates.length,
      isHot: current >= HOT_STREAK_THRESHOLD,
    };
  }

  if (habit.frequency === 'weekdays' || habit.frequency === 'specific_days') {
    const earliest = completedDates[0];
    let best = 0;
    let running = 0;
    let scan = earliest;
    while (scan <= today) {
      const scheduled = isHabitScheduledOnDate(habit, scan);
      const done = completedSet.has(scan);
      if (done) {
        running += 1;
        if (running > best) best = running;
      } else if (scheduled && scan < today) {
        running = 0;
      }
      scan = addDaysToYmd(scan, 1);
    }

    let current = 0;
    let cursor = today;
    for (let i = 0; i < 730; i++) {
      if (cursor < earliest) break;
      const done = completedSet.has(cursor);
      const scheduled = isHabitScheduledOnDate(habit, cursor);
      if (done) {
        current += 1;
      } else if (scheduled && cursor !== today) {
        break;
      }
      cursor = addDaysToYmd(cursor, -1);
    }

    return {
      currentStreak: current,
      bestStreak: Math.max(best, current),
      totalCompletions: completedDates.length,
      isHot: current >= HOT_STREAK_THRESHOLD,
    };
  }

  if (habit.frequency === 'specific_dates') {
    const scheduledAsc = Array.from(
      new Set([...(habit.specificDates || []), ...completedDates]),
    ).sort();
    let best = 0;
    let running = 0;
    for (const ymd of scheduledAsc) {
      if (ymd > today) continue;
      if (completedSet.has(ymd)) {
        running += 1;
        if (running > best) best = running;
      } else if ((habit.specificDates || []).includes(ymd) && ymd < today) {
        running = 0;
      }
    }

    let current = 0;
    for (let i = scheduledAsc.length - 1; i >= 0; i--) {
      const ymd = scheduledAsc[i];
      if (ymd > today) continue;
      if (completedSet.has(ymd)) {
        current += 1;
      } else if ((habit.specificDates || []).includes(ymd) && ymd !== today) {
        break;
      }
    }

    return {
      currentStreak: current,
      bestStreak: Math.max(best, current),
      totalCompletions: completedDates.length,
      isHot: current >= HOT_STREAK_THRESHOLD,
    };
  }

  // Default: daily
  let best = 1;
  let running = 1;
  for (let i = 1; i < completedDates.length; i++) {
    const prevNext = addDaysToYmd(completedDates[i - 1], 1);
    if (completedDates[i] === prevNext) {
      running += 1;
      if (running > best) best = running;
    } else {
      running = 1;
    }
  }

  let cursor = completedSet.has(today)
    ? today
    : completedSet.has(yesterday)
      ? yesterday
      : '';
  let current = 0;
  while (cursor && completedSet.has(cursor)) {
    current += 1;
    cursor = addDaysToYmd(cursor, -1);
  }

  return {
    currentStreak: current,
    bestStreak: Math.max(best, current),
    totalCompletions: completedDates.length,
    isHot: current >= HOT_STREAK_THRESHOLD,
  };
}

export function getHabitStreaks(habit: Habit): {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  isHot: boolean;
} {
  const completedDates = Object.keys(habit.completions)
    .filter((ymd) => getHabitDayStatus(habit, ymd).status === 'complete')
    .sort();
  return computeStreakFromCompletedDates(habit, completedDates);
}

export function getHabitSlotStreaks(
  habit: Habit,
  slotId: string,
): {
  currentStreak: number;
  bestStreak: number;
  totalCompletions: number;
  isHot: boolean;
} {
  const completedDates = Object.keys(habit.completions)
    .filter((ymd) => getHabitDayStatus(habit, ymd).completedSlotIds.includes(slotId))
    .sort();
  return computeStreakFromCompletedDates(habit, completedDates);
}

export interface TimeOfDayDayStatus {
  completed: number;
  scheduled: number;
  ratio: number;
  status: 'none' | 'partial' | 'complete';
  itemCount: number;
  completedItemNames: string[];
  pendingItemNames: string[];
}

export interface TimeOfDayScheduleStreak {
  currentStreak: number;
  bestStreak: number;
  totalPerfectDays: number;
  totalPartialDays: number;
  isHot: boolean;
  configuredCount: number;
}

export function getTimeOfDayConfiguredCount(
  habits: Habit[],
  timeOfDay: HabitTimeOfDay,
): number {
  let count = 0;
  for (const h of habits) {
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];
    if (slots.length > 0) {
      for (const slot of slots) {
        if ((slot.timeOfDay || 'anytime') === timeOfDay) count += 1;
      }
    } else if ((h.timeOfDay || 'anytime') === timeOfDay) {
      count += 1;
    }
  }
  return count;
}

export function getTimeOfDayDayStatus(
  habits: Habit[],
  timeOfDay: HabitTimeOfDay,
  ymd: string,
): TimeOfDayDayStatus {
  let completed = 0;
  let scheduled = 0;
  let itemCount = 0;
  const completedItemNames: string[] = [];
  const pendingItemNames: string[] = [];

  for (const h of habits) {
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];
    const isScheduled = isHabitScheduledOnDate(h, ymd);

    if (slots.length > 0) {
      const matchingSlots = slots.filter((s) => (s.timeOfDay || 'anytime') === timeOfDay);
      if (matchingSlots.length === 0) continue;
      const daySt = getHabitDayStatus(h, ymd);
      for (const slot of matchingSlots) {
        const done = daySt.completedSlotIds.includes(slot.id);
        if (isScheduled || done) {
          itemCount += 1;
        }
        if (isScheduled) {
          scheduled += 1;
        }
        if (done) {
          completed += 1;
          completedItemNames.push(`${h.title} (${slot.label})`);
        } else if (isScheduled) {
          pendingItemNames.push(`${h.title} (${slot.label})`);
        }
      }
    } else if ((h.timeOfDay || 'anytime') === timeOfDay) {
      const daySt = getHabitDayStatus(h, ymd);
      const hasProgress = daySt.status !== 'none';
      if (isScheduled || hasProgress) {
        itemCount += 1;
      }
      if (isScheduled) {
        scheduled += 1;
      }
      if (daySt.status === 'complete') {
        completed += 1;
        completedItemNames.push(h.title);
      } else if (daySt.status === 'partial') {
        completed += daySt.ratio;
        pendingItemNames.push(`${h.title} (${daySt.value}/${daySt.target})`);
      } else if (isScheduled) {
        pendingItemNames.push(h.title);
      }
    }
  }

  if (scheduled === 0 && completed === 0) {
    return {
      completed: 0,
      scheduled: 0,
      ratio: 0,
      status: 'none',
      itemCount,
      completedItemNames,
      pendingItemNames,
    };
  }

  if (scheduled === 0 && completed > 0) {
    return {
      completed: Math.round(completed * 10) / 10,
      scheduled: 0,
      ratio: 1,
      status: 'complete',
      itemCount,
      completedItemNames,
      pendingItemNames,
    };
  }

  const ratio = Math.min(1, completed / scheduled);
  const status: 'none' | 'partial' | 'complete' =
    completed >= scheduled - 0.001
      ? 'complete'
      : completed > 0
        ? 'partial'
        : 'none';

  return {
    completed: Math.round(completed * 10) / 10,
    scheduled,
    ratio,
    status,
    itemCount,
    completedItemNames,
    pendingItemNames,
  };
}

export function getTimeOfDayScheduleStreaks(
  habits: Habit[],
  timeOfDay: HabitTimeOfDay,
  referenceYmd: string = getLocalTodayYmd(),
): TimeOfDayScheduleStreak {
  const relevantHabits: Habit[] = [];
  let configuredCount = 0;

  for (const h of habits) {
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];
    if (slots.length > 0) {
      const matching = slots.filter((s) => (s.timeOfDay || 'anytime') === timeOfDay).length;
      if (matching > 0) {
        configuredCount += matching;
        relevantHabits.push(h);
      }
    } else if ((h.timeOfDay || 'anytime') === timeOfDay) {
      configuredCount += 1;
      relevantHabits.push(h);
    }
  }

  if (configuredCount === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      totalPerfectDays: 0,
      totalPartialDays: 0,
      isHot: false,
      configuredCount: 0,
    };
  }

  let earliest = referenceYmd;
  for (const h of relevantHabits) {
    const hEarliest = getHabitEarliestYmd(h, referenceYmd);
    if (hEarliest < earliest) earliest = hEarliest;
  }

  // Walk forward from earliest to referenceYmd
  let best = 0;
  let running = 0;
  let totalPerfectDays = 0;
  let totalPartialDays = 0;
  let scan = earliest;
  let safety = 0;
  while (scan <= referenceYmd && safety < 1460) {
    const st = getTimeOfDayDayStatus(relevantHabits, timeOfDay, scan);
    if (st.status === 'complete') {
      running += 1;
      totalPerfectDays += 1;
      if (running > best) best = running;
    } else {
      if (st.status === 'partial') totalPartialDays += 1;
      if (st.scheduled > 0 && scan < referenceYmd) {
        running = 0;
      }
    }
    scan = addDaysToYmd(scan, 1);
    safety += 1;
  }

  // Walk backward from referenceYmd to compute active current streak
  let current = 0;
  let cursor = referenceYmd;
  for (let i = 0; i < 730; i++) {
    if (cursor < earliest) break;
    const st = getTimeOfDayDayStatus(relevantHabits, timeOfDay, cursor);
    if (st.status === 'complete') {
      current += 1;
    } else if (st.scheduled > 0 && cursor !== referenceYmd) {
      break;
    }
    cursor = addDaysToYmd(cursor, -1);
  }

  return {
    currentStreak: current,
    bestStreak: Math.max(best, current),
    totalPerfectDays,
    totalPartialDays,
    isHot: current >= HOT_STREAK_THRESHOLD,
    configuredCount,
  };
}

export interface ScientificRollingWindowStats {
  pct: number;
  completedUnits: number;
  scheduledUnits: number;
  fullDays: number;
  partialDays: number;
}

export interface RoutineTimeOfDayAdherence {
  timeOfDay: HabitTimeOfDay;
  label: string;
  pct: number;
  completedCount: number;
  scheduledCount: number;
  bestActiveStreak: number;
  hasHotStreak: boolean;
}

export interface HabitStreakComparisonRow {
  habit: Habit;
  currentStreak: number;
  bestStreak: number;
  isHot: boolean;
  rate7d: number;
  rate30d: number;
  partialCount30d: number;
  slotStreaks: Array<{
    slot: HabitRoutineSlot;
    currentStreak: number;
    bestStreak: number;
    totalCompletions: number;
    isHot: boolean;
  }>;
}

export interface ScientificHabitAnalytics {
  rolling7d: ScientificRollingWindowStats;
  rolling30d: ScientificRollingWindowStats;
  rollingAllTime: ScientificRollingWindowStats;
  trend: {
    recent7Pct: number;
    prior7Pct: number;
    delta7Pct: number;
    recent14Pct: number;
    prior14Pct: number;
    delta14Pct: number;
    direction: 'improving' | 'steady' | 'dipping';
    hasBaseline: boolean;
  };
  routineAdherence: RoutineTimeOfDayAdherence[];
  recovery: {
    totalMisses: number;
    immediateRecoveries: number;
    immediateRecoveryPct: number | null;
    avgRecoveryDays: number | null;
  };
  timing: {
    sampleCount: number;
    avgAbsDiffMinutes: number | null;
    avgSignedDiffMinutes: number | null;
    onTimeRatePct: number | null;
  };
  habitComparisons: HabitStreakComparisonRow[];
}

function getHabitEarliestYmd(habit: Habit, fallbackYmd: string): string {
  const createdYmd = getYmdFromIso(habit.createdAt) || fallbackYmd;
  const completionKeys = Object.keys(habit.completions).sort();
  if (completionKeys.length > 0 && completionKeys[0] < createdYmd) {
    return completionKeys[0];
  }
  return createdYmd;
}

function daysBetweenYmds(startYmd: string, endYmd: string): number {
  const [sy, sm, sd] = startYmd.split('-').map(Number);
  const [ey, em, ed] = endYmd.split('-').map(Number);
  const startMs = makeManilaDate(sy, sm, sd, 12, 0, 0).getTime();
  const endMs = makeManilaDate(ey, em, ed, 12, 0, 0).getTime();
  return Math.round((endMs - startMs) / 86400000);
}

export function computeScientificHabitAnalytics(
  habits: Habit[],
  referenceYmd: string = getLocalTodayYmd(),
): ScientificHabitAnalytics {
  const computeWindow = (startYmd: string | null, endYmd: string): ScientificRollingWindowStats => {
    let earned = 0;
    let scheduled = 0;
    let fullDays = 0;
    let partialDays = 0;

    for (const h of habits) {
      const earliest = getHabitEarliestYmd(h, referenceYmd);
      const effectiveStart = startYmd && startYmd > earliest ? startYmd : earliest;
      if (effectiveStart > endYmd) continue;

      const spanDays = Math.max(1, daysBetweenYmds(effectiveStart, endYmd) + 1);
      if (h.frequency === 'weekly' || h.frequency === 'times_per_week') {
        const weeklyTarget =
          h.frequency === 'weekly' ? 1 : Math.max(1, Math.min(7, h.timesPerWeek || 3));
        const expected = Math.max(1, Math.round((spanDays / 7) * weeklyTarget * 10) / 10);
        let hEarned = 0;
        let cursor = effectiveStart;
        while (cursor <= endYmd) {
          const st = getHabitDayStatus(h, cursor);
          if (st.status === 'complete') {
            hEarned += 1;
            fullDays += 1;
          } else if (st.status === 'partial') {
            hEarned += st.ratio;
            partialDays += 1;
          }
          cursor = addDaysToYmd(cursor, 1);
        }
        scheduled += expected;
        earned += Math.min(expected, hEarned);
      } else {
        let cursor = effectiveStart;
        while (cursor <= endYmd) {
          const isSched = isHabitScheduledOnDate(h, cursor);
          const st = getHabitDayStatus(h, cursor);
          if (isSched) scheduled += 1;
          if (st.status === 'complete') {
            if (isSched) earned += 1;
            fullDays += 1;
          } else if (st.status === 'partial') {
            if (isSched) earned += st.ratio;
            partialDays += 1;
          }
          cursor = addDaysToYmd(cursor, 1);
        }
      }
    }

    const pct = scheduled > 0 ? Math.min(100, Math.round((earned / scheduled) * 100)) : 0;
    return {
      pct,
      completedUnits: Math.round(earned * 10) / 10,
      scheduledUnits: Math.round(scheduled * 10) / 10,
      fullDays,
      partialDays,
    };
  };

  const rolling7d = computeWindow(addDaysToYmd(referenceYmd, -6), referenceYmd);
  const prior7d = computeWindow(addDaysToYmd(referenceYmd, -13), addDaysToYmd(referenceYmd, -7));
  const rolling14d = computeWindow(addDaysToYmd(referenceYmd, -13), referenceYmd);
  const prior14d = computeWindow(
    addDaysToYmd(referenceYmd, -27),
    addDaysToYmd(referenceYmd, -14),
  );
  const rolling30d = computeWindow(addDaysToYmd(referenceYmd, -29), referenceYmd);
  const rollingAllTime = computeWindow(null, referenceYmd);

  const hasBaseline = prior7d.scheduledUnits > 0;
  const delta7Pct = hasBaseline ? rolling7d.pct - prior7d.pct : 0;
  const delta14Pct = prior14d.scheduledUnits > 0 ? rolling14d.pct - prior14d.pct : 0;
  const direction: 'improving' | 'steady' | 'dipping' = !hasBaseline
    ? 'steady'
    : delta7Pct >= 3
      ? 'improving'
      : delta7Pct <= -3
        ? 'dipping'
        : 'steady';

  // Routine adherence breakdown by time of day (last 30 days)
  const laneDefs: Array<{ timeOfDay: HabitTimeOfDay; label: string }> = [
    { timeOfDay: 'morning', label: 'Morning' },
    { timeOfDay: 'afternoon', label: 'Afternoon / Daytime' },
    { timeOfDay: 'evening', label: 'Evening' },
    { timeOfDay: 'night', label: 'Nighttime' },
    { timeOfDay: 'anytime', label: 'Anytime' },
  ];
  const laneBuckets = new Map<
    HabitTimeOfDay,
    { completed: number; scheduled: number; bestStreak: number; hasHot: boolean }
  >();
  for (const lane of laneDefs) {
    laneBuckets.set(lane.timeOfDay, { completed: 0, scheduled: 0, bestStreak: 0, hasHot: false });
  }

  const thirtyStart = addDaysToYmd(referenceYmd, -29);
  for (const h of habits) {
    const earliest = getHabitEarliestYmd(h, referenceYmd);
    const effectiveStart = thirtyStart > earliest ? thirtyStart : earliest;
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];

    if (slots.length > 0) {
      for (const slot of slots) {
        const lane = slot.timeOfDay || 'anytime';
        const bucket = laneBuckets.get(lane)!;
        const slotStreak = getHabitSlotStreaks(h, slot.id);
        if (slotStreak.currentStreak > bucket.bestStreak) {
          bucket.bestStreak = slotStreak.currentStreak;
        }
        if (slotStreak.isHot) bucket.hasHot = true;

        let cursor = effectiveStart;
        while (cursor <= referenceYmd) {
          if (isHabitScheduledOnDate(h, cursor)) {
            bucket.scheduled += 1;
            if (getHabitDayStatus(h, cursor).completedSlotIds.includes(slot.id)) {
              bucket.completed += 1;
            }
          }
          cursor = addDaysToYmd(cursor, 1);
        }
      }
    } else {
      const lane = h.timeOfDay || 'anytime';
      const bucket = laneBuckets.get(lane)!;
      const streak = getHabitStreaks(h);
      if (streak.currentStreak > bucket.bestStreak) {
        bucket.bestStreak = streak.currentStreak;
      }
      if (streak.isHot) bucket.hasHot = true;

      let cursor = effectiveStart;
      while (cursor <= referenceYmd) {
        if (isHabitScheduledOnDate(h, cursor)) {
          bucket.scheduled += 1;
          const st = getHabitDayStatus(h, cursor);
          if (st.status === 'complete') bucket.completed += 1;
          else if (st.status === 'partial') bucket.completed += st.ratio;
        }
        cursor = addDaysToYmd(cursor, 1);
      }
    }
  }

  const routineAdherence: RoutineTimeOfDayAdherence[] = laneDefs
    .map((lane) => {
      const b = laneBuckets.get(lane.timeOfDay)!;
      return {
        timeOfDay: lane.timeOfDay,
        label: lane.label,
        pct: b.scheduled > 0 ? Math.min(100, Math.round((b.completed / b.scheduled) * 100)) : 0,
        completedCount: Math.round(b.completed * 10) / 10,
        scheduledCount: b.scheduled,
        bestActiveStreak: b.bestStreak,
        hasHotStreak: b.hasHot,
      };
    })
    .filter((row) => row.scheduledCount > 0);

  // Bounce back / recovery rate
  let totalMisses = 0;
  let immediateRecoveries = 0;
  let recoveryDaysSum = 0;
  let recoveredMisses = 0;

  for (const h of habits) {
    if (h.frequency === 'times_per_week' || h.frequency === 'weekly') continue;
    const earliest = getHabitEarliestYmd(h, referenceYmd);
    const scheduledYmds: string[] = [];
    let cursor = earliest;
    while (cursor <= referenceYmd) {
      if (isHabitScheduledOnDate(h, cursor)) {
        scheduledYmds.push(cursor);
      }
      cursor = addDaysToYmd(cursor, 1);
    }

    for (let i = 0; i < scheduledYmds.length; i++) {
      const ymd = scheduledYmds[i];
      if (ymd >= referenceYmd) continue; // Don't treat today as missed yet
      const st = getHabitDayStatus(h, ymd).status;
      if (st === 'none') {
        totalMisses += 1;
        if (i + 1 < scheduledYmds.length) {
          const nextYmd = scheduledYmds[i + 1];
          if (getHabitDayStatus(h, nextYmd).status !== 'none') {
            immediateRecoveries += 1;
          }
        }
        for (let j = i + 1; j < scheduledYmds.length; j++) {
          const candYmd = scheduledYmds[j];
          if (getHabitDayStatus(h, candYmd).status !== 'none') {
            recoveryDaysSum += daysBetweenYmds(ymd, candYmd);
            recoveredMisses += 1;
            break;
          }
        }
      }
    }
  }

  // Schedule Timing Consistency (Planned vs Actual clock time)
  const signedDeltas: number[] = [];
  let onTimeCount = 0;
  for (const h of habits) {
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];

    for (const [ymd, entry] of Object.entries(h.completions)) {
      const [py, pm, pd] = ymd.split('-').map(Number);
      if (!py || !pm || !pd) continue;

      if (slots.length > 0) {
        const dayStatus = getHabitDayStatus(h, ymd);
        for (const slot of slots) {
          if (!slot.scheduledTime || !/^\d{2}:\d{2}/.test(slot.scheduledTime)) continue;
          if (!dayStatus.completedSlotIds.includes(slot.id)) continue;
          const completedAt = getHabitSlotCompletedAt(h, ymd, slot.id);
          if (!completedAt) continue;
          const [sh, sm] = slot.scheduledTime.split(':').map(Number);
          const plannedMs = makeManilaDate(py, pm, pd, sh, sm, 0).getTime();
          const actualMs = new Date(completedAt).getTime();
          if (Number.isNaN(actualMs)) continue;
          const diffMinutes = Math.round((actualMs - plannedMs) / 60000);
          if (Math.abs(diffMinutes) <= 24 * 60) {
            signedDeltas.push(diffMinutes);
            if (Math.abs(diffMinutes) <= 30) onTimeCount += 1;
          }
        }
      } else if (h.scheduledTime && /^\d{2}:\d{2}/.test(h.scheduledTime)) {
        if (getHabitDayStatus(h, ymd).status === 'none' || !entry.completedAt) continue;
        const [sh, sm] = h.scheduledTime.split(':').map(Number);
        const plannedMs = makeManilaDate(py, pm, pd, sh, sm, 0).getTime();
        const actualMs = new Date(entry.completedAt).getTime();
        if (Number.isNaN(actualMs)) continue;
        const diffMinutes = Math.round((actualMs - plannedMs) / 60000);
        if (Math.abs(diffMinutes) <= 24 * 60) {
          signedDeltas.push(diffMinutes);
          if (Math.abs(diffMinutes) <= 30) onTimeCount += 1;
        }
      }
    }
  }

  const sampleCount = signedDeltas.length;
  const avgAbsDiffMinutes =
    sampleCount > 0
      ? Math.round(
          signedDeltas.reduce((acc, d) => acc + Math.abs(d), 0) / sampleCount,
        )
      : null;
  const avgSignedDiffMinutes =
    sampleCount > 0
      ? Math.round(signedDeltas.reduce((acc, d) => acc + d, 0) / sampleCount)
      : null;
  const onTimeRatePct =
    sampleCount > 0 ? Math.round((onTimeCount / sampleCount) * 100) : null;

  // Per-habit comparison list
  const habitComparisons: HabitStreakComparisonRow[] = habits.map((h) => {
    const streak = getHabitStreaks(h);
    const earliest = getHabitEarliestYmd(h, referenceYmd);
    const calcHabitRate = (days: number): { pct: number; partialCount: number } => {
      const start = addDaysToYmd(referenceYmd, -(days - 1));
      const eff = start > earliest ? start : earliest;
      if (eff > referenceYmd) return { pct: 0, partialCount: 0 };
      let hSched = 0;
      let hEarn = 0;
      let partial = 0;
      let c = eff;
      while (c <= referenceYmd) {
        const isSched = isHabitScheduledOnDate(h, c);
        const st = getHabitDayStatus(h, c);
        if (isSched) hSched += 1;
        if (st.status === 'complete') {
          if (isSched || h.frequency === 'weekly' || h.frequency === 'times_per_week') {
            hEarn += 1;
          }
        } else if (st.status === 'partial') {
          partial += 1;
          if (isSched || h.frequency === 'weekly' || h.frequency === 'times_per_week') {
            hEarn += st.ratio;
          }
        }
        c = addDaysToYmd(c, 1);
      }
      if (h.frequency === 'weekly' || h.frequency === 'times_per_week') {
        const weeklyTarget =
          h.frequency === 'weekly' ? 1 : Math.max(1, Math.min(7, h.timesPerWeek || 3));
        const span = Math.max(1, daysBetweenYmds(eff, referenceYmd) + 1);
        hSched = Math.max(1, (span / 7) * weeklyTarget);
      }
      return {
        pct: hSched > 0 ? Math.min(100, Math.round((hEarn / hSched) * 100)) : 0,
        partialCount: partial,
      };
    };

    const w7 = calcHabitRate(7);
    const w30 = calcHabitRate(30);
    const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
    const slotStreaks =
      !isMeasurable && h.routineSlots && h.routineSlots.length > 1
        ? h.routineSlots.map((slot) => ({
            slot,
            ...getHabitSlotStreaks(h, slot.id),
          }))
        : [];

    return {
      habit: h,
      currentStreak: streak.currentStreak,
      bestStreak: streak.bestStreak,
      isHot: streak.isHot,
      rate7d: w7.pct,
      rate30d: w30.pct,
      partialCount30d: w30.partialCount,
      slotStreaks,
    };
  });

  return {
    rolling7d,
    rolling30d,
    rollingAllTime,
    trend: {
      recent7Pct: rolling7d.pct,
      prior7Pct: prior7d.pct,
      delta7Pct,
      recent14Pct: rolling14d.pct,
      prior14Pct: prior14d.pct,
      delta14Pct,
      direction,
      hasBaseline,
    },
    routineAdherence,
    recovery: {
      totalMisses,
      immediateRecoveries,
      immediateRecoveryPct:
        totalMisses > 0 ? Math.round((immediateRecoveries / totalMisses) * 100) : null,
      avgRecoveryDays:
        recoveredMisses > 0 ? Math.round((recoveryDaysSum / recoveredMisses) * 10) / 10 : null,
    },
    timing: {
      sampleCount,
      avgAbsDiffMinutes,
      avgSignedDiffMinutes,
      onTimeRatePct,
    },
    habitComparisons,
  };
}

export function resolveTaskQuadrant(task: ProjectTask): EisenhowerQuadrant {
  if (task.quadrant) return task.quadrant;
  const tomorrow = getLocalOffsetYmd(1);
  const isUrgentDue = Boolean(task.due && task.due <= tomorrow);
  if (task.priority === 'high') return 'q1';
  if (task.priority === 'medium') return isUrgentDue ? 'q1' : 'q2';
  if (task.priority === 'low') return isUrgentDue ? 'q3' : 'q4';
  return isUrgentDue ? 'q3' : 'q4';
}

export function resolveTaskDueBucket(
  due?: string,
): 'overdue' | 'next7' | 'later' | 'nodate' {
  if (!due) return 'nodate';
  const today = getLocalTodayYmd();
  const next7 = getLocalOffsetYmd(7);
  if (due < today) return 'overdue';
  if (due <= next7) return 'next7';
  return 'later';
}

export function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.48);
    });
  } catch {
    // ignore Web Audio restriction
  }
}

export function normalizeHHMM(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  const hhmm = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (hhmm) {
    const h = Math.min(23, Math.max(0, Number(hhmm[1])));
    const m = Math.min(59, Math.max(0, Number(hhmm[2])));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const isoMatch = trimmed.match(/T(\d{2}):(\d{2})/);
  if (isoMatch) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const parts = getManilaParts(parsed);
      return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
    }
    return `${isoMatch[1]}:${isoMatch[2]}`;
  }
  return '';
}

export function calculateDurationMin(startTime?: string, endTime?: string): number | '' {
  const s = normalizeHHMM(startTime);
  const e = normalizeHHMM(endTime);
  if (!s || !e) return '';
  const [sh, sm] = s.split(':').map(Number);
  const [eh, em] = e.split(':').map(Number);
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

export function calculateDateTimeDurationMin(
  startDate?: string,
  startTime?: string,
  endDate?: string,
  endTime?: string,
): number | '' {
  const s = normalizeHHMM(startTime);
  const e = normalizeHHMM(endTime);
  if (!s || !e) return '';
  const sd = toYmdDate(startDate);
  const ed = toYmdDate(endDate);
  if (!sd || !ed) return calculateDurationMin(s, e);
  const [sy, sm, sday] = sd.split('-').map(Number);
  const [ey, em, eday] = ed.split('-').map(Number);
  const [sh, smin] = s.split(':').map(Number);
  const [eh, emin] = e.split(':').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sday, sh, smin);
  const endUtc = Date.UTC(ey, em - 1, eday, eh, emin);
  let diff = Math.round((endUtc - startUtc) / 60000);
  if (sd === ed && diff < 0) {
    diff += 24 * 60;
  }
  return diff >= 0 ? diff : '';
}

export function calculateDaysDelayed(oldDate?: string, newDate?: string): number {
  if (!oldDate || !newDate) return 0;
  const oMatch = oldDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  const nMatch = newDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!oMatch || !nMatch) return 0;
  const oldUtc = Date.UTC(Number(oMatch[1]), Number(oMatch[2]) - 1, Number(oMatch[3]));
  const newUtc = Date.UTC(Number(nMatch[1]), Number(nMatch[2]) - 1, Number(nMatch[3]));
  return Math.round((newUtc - oldUtc) / 86_400_000);
}

export function toYmdDate(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  const ymd = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (ymd) return ymd[1];
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const p = getManilaParts(parsed);
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  }
  return '';
}

export function formatRecordId(prefix: 'TSK' | 'HAB' | 'PRC', num: number): string {
  return `${prefix}-${String(Math.max(1, Math.floor(num))).padStart(4, '0')}`;
}

export function getHabitTargetCount(habit: Habit): number {
  if (habit.habitType === 'measurable') {
    return Math.max(1, habit.targetValue ?? 1);
  }
  if (habit.routineSlots && habit.routineSlots.length > 0) {
    return habit.routineSlots.length;
  }
  return 1;
}

export function getNowHHMM(date: Date = new Date()): string {
  const parts = getManilaParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

export function getHabitDurationUnit(unit?: string): 'minutes' | 'hours' | null {
  if (!unit) return null;
  const u = unit.trim().toLowerCase();
  if (/^(min|mins|minute|minutes|m)$/.test(u)) return 'minutes';
  if (/^(hr|hrs|hour|hours|h)$/.test(u)) return 'hours';
  return null;
}

export function roundHabitNumber(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function computeHabitLogValue(
  habit: Habit,
  log: Pick<HabitLogEntry, 'value' | 'durationMin' | 'startDate' | 'startTime' | 'endDate' | 'endTime'>,
): number {
  if (typeof log.value === 'number' && Number.isFinite(log.value) && log.value >= 0) {
    return log.value;
  }
  const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
  if (!isMeasurable) return 1;
  const unit = getHabitDurationUnit(habit.unit);
  if (!unit) return 0;
  const mins =
    typeof log.durationMin === 'number' && log.durationMin > 0
      ? log.durationMin
      : calculateDateTimeDurationMin(log.startDate, log.startTime, log.endDate, log.endTime);
  if (typeof mins !== 'number' || mins <= 0) return 0;
  return unit === 'hours' ? roundHabitNumber(mins / 60, 2) : roundHabitNumber(mins, 1);
}

export function summarizeHabitLogs(
  habit: Habit,
  ymd: string,
  logs: HabitLogEntry[],
  existing?: HabitCompletionEntry,
): HabitCompletionEntry | null {
  if (logs.length === 0) return null;

  const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
  const target = getHabitTargetCount(habit);

  let totalDuration = 0;
  let totalValue = 0;
  let earliestStartKey = '';
  let earliestStartDate = '';
  let earliestStartTime = '';
  let latestEndKey = '';
  let latestEndDate = '';
  let latestEndTime = '';
  let latestLoggedAt = existing?.completedAt || new Date().toISOString();

  for (const log of logs) {
    const sDate = toYmdDate(log.startDate) || ymd;
    const sTime = normalizeHHMM(log.startTime);
    const eDate = toYmdDate(log.endDate) || ymd;
    const eTime = normalizeHHMM(log.endTime);

    const mins =
      typeof log.durationMin === 'number' && log.durationMin > 0
        ? log.durationMin
        : calculateDateTimeDurationMin(sDate, sTime, eDate, eTime);
    if (typeof mins === 'number' && mins > 0) {
      totalDuration += mins;
    }

    totalValue += computeHabitLogValue(habit, log);

    const startKey = `${sDate}T${sTime || '99:99'}`;
    if (!earliestStartKey || startKey < earliestStartKey) {
      earliestStartKey = startKey;
      earliestStartDate = sDate;
      earliestStartTime = sTime;
    }

    const endKey = `${eDate}T${eTime || '00:00'}`;
    if (!latestEndKey || endKey >= latestEndKey) {
      latestEndKey = endKey;
      latestEndDate = eDate;
      latestEndTime = eTime;
    }

    if (log.loggedAt && log.loggedAt > latestLoggedAt) {
      latestLoggedAt = log.loggedAt;
    }
  }

  const roundedDuration = totalDuration > 0 ? roundHabitNumber(totalDuration, 1) : undefined;
  const roundedValue = isMeasurable ? roundHabitNumber(totalValue, 2) : roundHabitNumber(totalValue, 0);
  const reachedTarget = isMeasurable ? roundedValue >= target : roundedValue >= 1;
  const lastLogWithNote = [...logs].reverse().find((l) => l.notes && l.notes.trim());

  return {
    ...existing,
    completedAt: latestLoggedAt,
    value: isMeasurable ? roundedValue : existing?.value,
    startDate: earliestStartDate && earliestStartDate !== ymd ? earliestStartDate : undefined,
    endDate: latestEndDate && latestEndDate !== ymd ? latestEndDate : undefined,
    startTime: earliestStartTime || undefined,
    endTime: latestEndTime || undefined,
    durationMin: roundedDuration,
    notes: lastLogWithNote?.notes?.trim() || existing?.notes,
    logs,
    status: reachedTarget ? 'Done' : 'In Progress',
  };
}

export function getExistingHabitLogs(
  habit: Habit,
  ymd: string,
  entry?: HabitCompletionEntry,
): HabitLogEntry[] {
  if (!entry) return [];
  if (Array.isArray(entry.logs) && entry.logs.length > 0) {
    return entry.logs;
  }
  // Legacy single-entry fallback so adding a new log never loses earlier progress
  if (
    entry.startTime ||
    entry.endTime ||
    (typeof entry.durationMin === 'number' && entry.durationMin > 0) ||
    (typeof entry.value === 'number' && entry.value > 0)
  ) {
    const startDate = toYmdDate(entry.startDate) || ymd;
    const endDate = toYmdDate(entry.endDate) || ymd;
    const startTime = normalizeHHMM(entry.startTime);
    const endTime = normalizeHHMM(entry.endTime);
    const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
    return [
      {
        id: `legacy-${ymd}`,
        startDate,
        startTime,
        endDate,
        endTime,
        durationMin: entry.durationMin,
        value: isMeasurable ? entry.value : 1,
        notes: entry.notes,
        loggedAt: entry.completedAt || new Date().toISOString(),
      },
    ];
  }
  return [];
}
