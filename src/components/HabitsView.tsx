import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  ListChecks,
  Moon,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import {
  FocusItem,
  Habit,
  HabitColor,
  HabitFrequency,
  HabitRoutineSlot,
  HabitTimeOfDay,
  HabitType,
  ProjectFolder,
  ProjectTask,
} from '../types';
import {
  HABIT_COLORS,
  HABIT_ICONS,
  HabitIconGlyph,
  getHabitColorHex,
  getHabitColorTextClass,
} from '../utils/habitStyle';
import {
  addDaysToYmd,
  formatClockTime12h,
  formatDayHeadingFromYmd,
  formatHabitScheduleLabel,
  formatLocalDateTime,
  formatManilaDate,
  formatTimeShort,
  generateId,
  getHabitDayStatus,
  getHabitSlotCompletedAt,
  getHabitSlotStreaks,
  getHabitStreaks,
  getLocalTodayYmd,
  getManilaParts,
  getMondayOfWeek,
  getTimeOfDayDayStatus,
  getTimeOfDayScheduleStreaks,
  isHabitScheduledOnDate,
  makeManilaDate,
  TimeOfDayDayStatus,
  toLocalYmd,
  useEscapeKey,
} from '../utils/time';
import { ConfirmModal } from './ConfirmModal';
import { HabitLogModal, HabitLogSavePayload } from './HabitLogModal';
import { HabitCircleGlyph, HabitCreatePayload } from './QuickHabitsCard';

interface HabitsViewProps {
  habits: Habit[];
  folders: ProjectFolder[];
  categories?: string[];
  onToggleHabitDate: (habitId: string, ymd: string) => void;
  onToggleHabitSlot: (habitId: string, ymd: string, slotId: string) => void;
  onLogHabitValue: (habitId: string, ymd: string, value: number) => void;
  onLogHabitEntry?: (habitId: string, ymd: string, payload: HabitLogSavePayload) => void;
  onDeleteHabitLog?: (habitId: string, ymd: string, logId: string) => void;
  onClearHabitEntry?: (habitId: string, ymd: string) => void;
  onToggleTaskComplete: (task: ProjectTask) => Promise<void>;
  onSelectFocusItem: (item: FocusItem, autoStart?: boolean) => void;
  onCreateHabit: (input: HabitCreatePayload) => void;
  onUpdateHabit: (habitId: string, updates: HabitCreatePayload) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenSettings: () => void;
  subView?: 'all' | 'board' | 'matrix';
  onChangeSubView?: (view: 'all' | 'board' | 'matrix') => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_TOGGLES: Array<{ day: number; short: string; label: string }> = [
  { day: 1, short: 'Mon', label: 'Monday' },
  { day: 2, short: 'Tue', label: 'Tuesday' },
  { day: 3, short: 'Wed', label: 'Wednesday' },
  { day: 4, short: 'Thu', label: 'Thursday' },
  { day: 5, short: 'Fri', label: 'Friday' },
  { day: 6, short: 'Sat', label: 'Saturday' },
  { day: 0, short: 'Sun', label: 'Sunday' },
];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const TIME_LANES: Array<{
  id: HabitTimeOfDay;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  hex: string;
}> = [
  { id: 'morning', label: 'Morning', icon: Sunrise, iconColor: 'text-amber-400', hex: '#f59e0b' },
  {
    id: 'afternoon',
    label: 'Afternoon / Daytime',
    icon: Sun,
    iconColor: 'text-yellow-400',
    hex: '#eab308',
  },
  { id: 'evening', label: 'Evening', icon: Sunset, iconColor: 'text-orange-400', hex: '#f97316' },
  { id: 'night', label: 'Nighttime', icon: Moon, iconColor: 'text-indigo-400', hex: '#6366f1' },
  {
    id: 'anytime',
    label: 'Anytime & Tasks',
    icon: ListChecks,
    iconColor: 'text-blue-400',
    hex: '#3b82f6',
  },
];

function buildYearMatrixColumns(year: number): Array<{
  weekIdx: number;
  monthLabel?: string;
  days: Array<{ ymd: string; inYear: boolean; date: Date }>;
}> {
  const jan1 = makeManilaDate(year, 1, 1);
  const startMonday = getMondayOfWeek(jan1);
  const dec31 = makeManilaDate(year, 12, 31);

  const columns: Array<{
    weekIdx: number;
    monthLabel?: string;
    days: Array<{ ymd: string; inYear: boolean; date: Date }>;
  }> = [];

  const sp = getManilaParts(startMonday);
  let dayOffset = 0;
  let weekIdx = 0;
  let lastLabeledMonth = -1;

  while (true) {
    const weekStart = makeManilaDate(sp.year, sp.month, sp.day + dayOffset);
    if (weekStart > dec31 && getManilaParts(weekStart).dayOfWeek === 1) break;

    const days: Array<{ ymd: string; inYear: boolean; date: Date }> = [];
    let monthLabel: string | undefined;

    for (let row = 0; row < 7; row++) {
      const d = makeManilaDate(sp.year, sp.month, sp.day + dayOffset);
      const dp = getManilaParts(d);
      const inYear = dp.year === year;
      if (inYear && dp.day <= 7 && dp.month - 1 !== lastLabeledMonth) {
        monthLabel = MONTH_LABELS[dp.month - 1];
        lastLabeledMonth = dp.month - 1;
      }
      days.push({ ymd: toLocalYmd(d), inYear, date: d });
      dayOffset += 1;
    }

    columns.push({ weekIdx, monthLabel, days });
    weekIdx += 1;
    if (weekIdx > 55) break;
  }

  return columns;
}

function buildMonthCalendarGrid(year: number, month1to12: number): Array<string | null> {
  const firstDay = makeManilaDate(year, month1to12, 1, 12, 0, 0);
  const firstDow = getManilaParts(firstDay).dayOfWeek; // 0=Sun..6=Sat
  const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1; // Mon-first grid
  const daysInMonth = getManilaParts(makeManilaDate(year, month1to12 + 1, 0, 12, 0, 0)).day;

  const cells: Array<string | null> = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toLocalYmd(makeManilaDate(year, month1to12, day, 12, 0, 0)));
  }
  return cells;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  folders,
  categories = ['Health', 'Work', 'Study', 'Personal', 'Finance', 'Errands', 'Creative', 'Admin'],
  onToggleHabitDate,
  onToggleHabitSlot,
  onLogHabitValue,
  onLogHabitEntry,
  onDeleteHabitLog,
  onClearHabitEntry,
  onToggleTaskComplete,
  onSelectFocusItem,
  onCreateHabit,
  onUpdateHabit,
  onDeleteHabit,
  onOpenSettings,
  subView,
  onChangeSubView,
}) => {
  const todayYmd = getLocalTodayYmd();
  const todayParts = getManilaParts(new Date());

  const [internalSubView, setInternalSubView] = useState<'all' | 'board' | 'matrix'>('all');
  const habitSubView = subView ?? internalSubView;
  const setHabitSubView = (view: 'all' | 'board' | 'matrix') => {
    setInternalSubView(view);
    onChangeSubView?.(view);
  };
  const [boardYmd, setBoardYmd] = useState<string>(todayYmd);

  // Create / Edit Habit Form State
  const [showForm, setShowForm] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState(categories[0] || 'Health');
  const [formTags, setFormTags] = useState('');
  const [formEndTime, setFormEndTime] = useState('');
  const [formAccent, setFormAccent] = useState<HabitColor>('emerald');
  const [formIcon, setFormIcon] = useState<string>('sparkles');
  const [formFreq, setFormFreq] = useState<HabitFrequency>('daily');
  const [formDaysOfWeek, setFormDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [formTimesPerWeek, setFormTimesPerWeek] = useState<number>(3);
  const [formSpecificDates, setFormSpecificDates] = useState<string[]>([todayYmd]);
  const [pickerMonth, setPickerMonth] = useState<{ year: number; month: number }>({
    year: todayParts.year,
    month: todayParts.month,
  });

  const [formOccurrenceMode, setFormOccurrenceMode] = useState<'single' | 'multiple'>('single');
  const [formTimeOfDay, setFormTimeOfDay] = useState<HabitTimeOfDay>('anytime');
  const [formScheduledTime, setFormScheduledTime] = useState<string>('');
  const [formRoutineSlots, setFormRoutineSlots] = useState<HabitRoutineSlot[]>([
    { id: 'slot-day', label: 'Daytime Routine', timeOfDay: 'afternoon', scheduledTime: '10:00' },
    { id: 'slot-night', label: 'Nighttime Routine', timeOfDay: 'night', scheduledTime: '21:30' },
  ]);

  const [formType, setFormType] = useState<HabitType>('boolean');
  const [formTargetValue, setFormTargetValue] = useState('8');
  const [formUnit, setFormUnit] = useState('hours');

  const [deletingHabit, setDeletingHabit] = useState<Habit | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Weekly Matrix Anchor (Monday-based)
  const [weekAnchor, setWeekAnchor] = useState<Date>(() => getMondayOfWeek(new Date()));

  // Year Heatmap Anchor
  const [heatmapYear, setHeatmapYear] = useState<number>(() => todayParts.year);
  const [hoveredCell, setHoveredCell] = useState<{ habitId: string; text: string } | null>(null);
  const [hoveredScheduleCell, setHoveredScheduleCell] = useState<{
    lane: HabitTimeOfDay;
    text: string;
  } | null>(null);
  const [heatmapSlotScope, setHeatmapSlotScope] = useState<Record<string, string>>({});

  // Measurable & Multi-Slot logger popovers
  const [measureTarget, setMeasureTarget] = useState<{ habit: Habit; ymd: string } | null>(null);
  const [slotTarget, setSlotTarget] = useState<{ habit: Habit; ymd: string } | null>(null);

  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingHabitId(null);
  });
  useEscapeKey(Boolean(measureTarget), () => setMeasureTarget(null));
  useEscapeKey(Boolean(slotTarget), () => setSlotTarget(null));

  const weekDays = useMemo(() => {
    const wp = getManilaParts(weekAnchor);
    return Array.from({ length: 7 }, (_, i) => {
      const d = makeManilaDate(wp.year, wp.month, wp.day + i, 12, 0, 0);
      return {
        date: d,
        ymd: toLocalYmd(d),
        label: WEEKDAY_LABELS[i],
      };
    });
  }, [weekAnchor]);

  const yearColumns = useMemo(() => buildYearMatrixColumns(heatmapYear), [heatmapYear]);
  const monthGridCells = useMemo(
    () => buildMonthCalendarGrid(pickerMonth.year, pickerMonth.month),
    [pickerMonth],
  );

  // Memoized Time-of-Day Schedule Heatmaps (Morning, Afternoon, Evening, Nighttime, Anytime)
  const scheduleHeatmaps = useMemo(() => {
    return TIME_LANES.map((lane) => {
      const streak = getTimeOfDayScheduleStreaks(habits, lane.id, todayYmd);
      const dayStatusMap = new Map<string, TimeOfDayDayStatus>();
      let yearPerfectCount = 0;
      let yearPartialCount = 0;
      let earnedToDate = 0;
      let scheduledToDate = 0;

      if (streak.configuredCount > 0) {
        for (const col of yearColumns) {
          for (const day of col.days) {
            if (!day.inYear) continue;
            const st = getTimeOfDayDayStatus(habits, lane.id, day.ymd);
            dayStatusMap.set(day.ymd, st);
            if (day.ymd <= todayYmd) {
              if (st.scheduled > 0) {
                scheduledToDate += 1;
                earnedToDate += st.ratio;
              }
              if (st.status === 'complete') yearPerfectCount += 1;
              else if (st.status === 'partial') yearPartialCount += 1;
            }
          }
        }
      }

      const consistencyPct =
        scheduledToDate > 0 ? Math.min(100, Math.round((earnedToDate / scheduledToDate) * 100)) : 0;

      return {
        lane,
        streak,
        dayStatusMap,
        yearPerfectCount,
        yearPartialCount,
        consistencyPct,
      };
    }).filter((item) => item.streak.configuredCount > 0);
  }, [habits, yearColumns, todayYmd]);

  // Top KPI calculations (respecting scheduled dates)
  const summary = useMemo(() => {
    let bestCurrent = 0;
    let bestEver = 0;
    let unsyncedCount = 0;
    let weekCompleteSlots = 0;
    let totalWeekSlots = 0;

    for (const h of habits) {
      const s = getHabitStreaks(h);
      if (s.currentStreak > bestCurrent) bestCurrent = s.currentStreak;
      if (s.bestStreak > bestEver) bestEver = s.bestStreak;

      if (h.frequency === 'times_per_week' || h.frequency === 'weekly') {
        const weeklyTarget = h.frequency === 'weekly' ? 1 : Math.max(1, Math.min(7, h.timesPerWeek || 3));
        totalWeekSlots += weeklyTarget;
        let doneInWeek = 0;
        for (const wd of weekDays) {
          if (getHabitDayStatus(h, wd.ymd).status === 'complete') doneInWeek += 1;
        }
        weekCompleteSlots += Math.min(weeklyTarget, doneInWeek);
      } else {
        for (const wd of weekDays) {
          const scheduled = isHabitScheduledOnDate(h, wd.ymd);
          const done = getHabitDayStatus(h, wd.ymd).status === 'complete';
          if (scheduled) totalWeekSlots += 1;
          if (done && scheduled) weekCompleteSlots += 1;
        }
      }

      const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
      const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];
      for (const [ymd, entry] of Object.entries(h.completions)) {
        const dayStatus = getHabitDayStatus(h, ymd);
        if (slots.length > 0 && slots.some((s) => Boolean(s.scheduledTime))) {
          for (const slot of slots) {
            if (!dayStatus.completedSlotIds.includes(slot.id)) continue;
            if (!slot.scheduledTime) continue;
            if (!entry.slotCompletions?.[slot.id]?.calendarEventId && !entry.calendarEventId) {
              unsyncedCount += 1;
            }
          }
        } else if (!entry.calendarEventId && dayStatus.status === 'complete') {
          unsyncedCount += 1;
        }
      }
    }

    const thisWeekPct =
      totalWeekSlots > 0 ? Math.min(100, Math.round((weekCompleteSlots / totalWeekSlots) * 100)) : 0;

    return {
      thisWeekPct,
      weekCompleteSlots,
      totalWeekSlots,
      bestCurrent,
      bestEver,
      unsyncedCount,
    };
  }, [habits, weekDays]);

  // Routine Board data for boardYmd (habits + routine slots + due tasks)
  const boardData = useMemo(() => {
    type RoutineBoardHabitItem = {
      kind: 'habit';
      key: string;
      habit: Habit;
      slot?: HabitRoutineSlot;
      lane: HabitTimeOfDay;
      sortTime: string;
      isDone: boolean;
      isPartial: boolean;
      ratio: number;
      partialBadge?: string;
      streakDays: number;
      isHot: boolean;
      doneClock?: string;
      subtitle: string;
    };

    type RoutineBoardTaskItem = {
      kind: 'task';
      key: string;
      task: ProjectTask;
      folderTitle: string;
      lane: HabitTimeOfDay;
    };

    const lanes = new Map<HabitTimeOfDay, { habits: RoutineBoardHabitItem[]; tasks: RoutineBoardTaskItem[] }>();
    for (const lane of TIME_LANES) {
      lanes.set(lane.id, { habits: [], tasks: [] });
    }

    let totalCheckpoints = 0;
    let doneCheckpoints = 0;

    for (const h of habits) {
      if (!isHabitScheduledOnDate(h, boardYmd)) continue;
      const dayStatus = getHabitDayStatus(h, boardYmd);
      const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
      const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];

      if (slots.length > 0) {
        for (const slot of slots) {
          totalCheckpoints += 1;
          const isSlotDone = dayStatus.completedSlotIds.includes(slot.id);
          if (isSlotDone) doneCheckpoints += 1;
          const slotStreak = getHabitSlotStreaks(h, slot.id);
          const doneAt = isSlotDone
            ? getHabitSlotCompletedAt(h, boardYmd, slot.id)
            : undefined;
          const laneId = slot.timeOfDay || 'anytime';
          lanes.get(laneId)?.habits.push({
            kind: 'habit',
            key: `${h.id}:${slot.id}`,
            habit: h,
            slot,
            lane: laneId,
            sortTime: slot.scheduledTime || '99:99',
            isDone: isSlotDone,
            isPartial: false,
            ratio: isSlotDone ? 1 : 0,
            streakDays: slotStreak.currentStreak,
            isHot: slotStreak.isHot,
            doneClock: doneAt ? formatTimeShort(doneAt) : undefined,
            subtitle: `${slot.label}${slot.scheduledTime ? ` · ${formatClockTime12h(slot.scheduledTime)}` : ''}`,
          });
        }
      } else {
        totalCheckpoints += 1;
        const isDone = dayStatus.status === 'complete';
        const isPartial = dayStatus.status === 'partial';
        if (isDone) doneCheckpoints += 1;
        const streak = getHabitStreaks(h);
        const doneAt = dayStatus.status !== 'none' ? dayStatus.entry?.completedAt : undefined;
        const laneId = h.timeOfDay || 'anytime';
        lanes.get(laneId)?.habits.push({
          kind: 'habit',
          key: h.id,
          habit: h,
          lane: laneId,
          sortTime: h.scheduledTime || '99:99',
          isDone,
          isPartial,
          ratio: dayStatus.ratio,
          partialBadge: isPartial ? `${dayStatus.value}/${dayStatus.target}` : undefined,
          streakDays: streak.currentStreak,
          isHot: streak.isHot,
          doneClock: doneAt ? formatTimeShort(doneAt) : undefined,
          subtitle: isMeasurable
            ? `${dayStatus.value}/${dayStatus.target} ${h.unit || ''}${h.scheduledTime ? ` · ${formatClockTime12h(h.scheduledTime)}` : ''}`
            : h.scheduledTime
              ? `Scheduled · ${formatClockTime12h(h.scheduledTime)}`
              : formatHabitScheduleLabel(h),
        });
      }
    }

    for (const bucket of lanes.values()) {
      bucket.habits.sort((a, b) => a.sortTime.localeCompare(b.sortTime));
    }

    let totalTasks = 0;
    let doneTasks = 0;
    for (const folder of folders) {
      for (const task of folder.tasks) {
        if (task.deletedAt) continue;
        if (task.due === boardYmd) {
          totalTasks += 1;
          if (task.status === 'completed') doneTasks += 1;
          lanes.get('anytime')?.tasks.push({
            kind: 'task',
            key: task.id,
            task,
            folderTitle: folder.title,
            lane: 'anytime',
          });
        }
      }
    }

    return { lanes, totalCheckpoints, doneCheckpoints, totalTasks, doneTasks };
  }, [habits, folders, boardYmd]);

  const openCreateForm = () => {
    setEditingHabitId(null);
    setFormTitle('');
    setFormAccent('emerald');
    setFormIcon('sparkles');
    setFormFreq('daily');
    setFormDaysOfWeek([1, 2, 3, 4, 5]);
    setFormTimesPerWeek(3);
    setFormSpecificDates([todayYmd]);
    setPickerMonth({ year: todayParts.year, month: todayParts.month });
    setFormOccurrenceMode('single');
    setFormTimeOfDay('anytime');
    setFormScheduledTime('');
    setFormEndTime('');
    setFormCategory(categories[0] || 'Health');
    setFormTags('');
    setFormRoutineSlots([
      { id: `slot-${generateId()}`, label: 'Daytime Routine', timeOfDay: 'afternoon', scheduledTime: '10:00' },
      { id: `slot-${generateId()}`, label: 'Nighttime Routine', timeOfDay: 'night', scheduledTime: '21:30' },
    ]);
    setFormType('boolean');
    setFormTargetValue('8');
    setFormUnit('hours');
    setShowForm(true);
  };

  const openEditForm = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setFormTitle(habit.title);
    setFormCategory(habit.category || categories[0] || 'Health');
    setFormTags((habit.tags || []).join(', '));
    setFormEndTime(habit.endTime || '');
    setFormAccent(habit.accent);
    setFormIcon(habit.icon || 'sparkles');
    setFormFreq(habit.frequency);
    setFormDaysOfWeek(habit.daysOfWeek && habit.daysOfWeek.length > 0 ? habit.daysOfWeek : [1, 2, 3, 4, 5]);
    setFormTimesPerWeek(habit.timesPerWeek || 3);
    setFormSpecificDates(habit.specificDates && habit.specificDates.length > 0 ? habit.specificDates : [todayYmd]);
    setPickerMonth({ year: todayParts.year, month: todayParts.month });

    if (habit.routineSlots && habit.routineSlots.length > 0) {
      setFormOccurrenceMode('multiple');
      setFormRoutineSlots(habit.routineSlots);
      setFormTimeOfDay(habit.timeOfDay || 'anytime');
      setFormScheduledTime(habit.scheduledTime || '');
    } else {
      setFormOccurrenceMode('single');
      setFormTimeOfDay(habit.timeOfDay || 'anytime');
      setFormScheduledTime(habit.scheduledTime || '');
      setFormRoutineSlots([
        { id: `slot-${generateId()}`, label: 'Daytime Routine', timeOfDay: 'afternoon', scheduledTime: '10:00' },
        { id: `slot-${generateId()}`, label: 'Nighttime Routine', timeOfDay: 'night', scheduledTime: '21:30' },
      ]);
    }

    setFormType(habit.habitType || 'boolean');
    setFormTargetValue(String(habit.targetValue || 8));
    setFormUnit(habit.unit || 'hours');
    setShowForm(true);
  };

  const handleToggleDayOfWeek = (day: number) => {
    setFormDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev; // keep at least 1 day selected
        return prev.filter((d) => d !== day);
      }
      return [...prev, day];
    });
  };

  const handleToggleSpecificDate = (ymd: string) => {
    setFormSpecificDates((prev) =>
      prev.includes(ymd) ? prev.filter((d) => d !== ymd) : [...prev, ymd].sort(),
    );
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formTitle.trim();
    if (!trimmed) return;

    const cleanedSlots =
      formType === 'boolean' && formOccurrenceMode === 'multiple'
        ? formRoutineSlots
            .map((s) => ({
              ...s,
              label: s.label.trim() || 'Routine',
              scheduledTime: s.scheduledTime?.trim() || undefined,
            }))
            .filter((s) => s.label.length > 0)
        : undefined;

    const payload: HabitCreatePayload = {
      title: trimmed,
      category: formCategory.trim() || 'Health',
      tags: formTags
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean),
      accent: formAccent,
      icon: formIcon,
      frequency: formFreq,
      daysOfWeek: formFreq === 'specific_days' ? formDaysOfWeek : undefined,
      timesPerWeek:
        formFreq === 'times_per_week' ? Math.max(1, Math.min(7, formTimesPerWeek)) : undefined,
      specificDates: formFreq === 'specific_dates' ? formSpecificDates : undefined,
      timeOfDay: formOccurrenceMode === 'single' ? formTimeOfDay : undefined,
      scheduledTime:
        formOccurrenceMode === 'single' && formScheduledTime.trim()
          ? formScheduledTime.trim()
          : undefined,
      endTime:
        formOccurrenceMode === 'single' && formEndTime.trim()
          ? formEndTime.trim()
          : undefined,
      routineSlots: cleanedSlots && cleanedSlots.length > 0 ? cleanedSlots : undefined,
      habitType: formType,
      targetValue:
        formType === 'measurable' ? Math.max(1, Number(formTargetValue) || 1) : undefined,
      unit: formType === 'measurable' ? formUnit.trim() || 'units' : undefined,
    };

    if (editingHabitId) {
      onUpdateHabit(editingHabitId, payload);
    } else {
      onCreateHabit(payload);
    }
    setShowForm(false);
    setEditingHabitId(null);
    setFormTitle('');
  };

  const handleDayCellClick = (habit: Habit, ymd: string) => {
    const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
    if (isMeasurable) {
      setMeasureTarget({ habit, ymd });
      return;
    }
    if (habit.routineSlots && habit.routineSlots.length > 1) {
      setSlotTarget({ habit, ymd });
      return;
    }
    onToggleHabitDate(habit.id, ymd);
  };

  const shiftWeek = (deltaWeeks: number) => {
    const wp = getManilaParts(weekAnchor);
    setWeekAnchor(makeManilaDate(wp.year, wp.month, wp.day + deltaWeeks * 7));
  };

  const weekRangeLabel = `${formatManilaDate(weekDays[0].date, {
    month: 'short',
    day: 'numeric',
  })} – ${formatManilaDate(weekDays[6].date, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;

  return (
    <div className="space-y-6">
      {/* Top 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>This Week %</span>
            <Check className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-white">
            {summary.thisWeekPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.weekCompleteSlots} of {summary.totalWeekSlots} scheduled targets met
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Best Streak Now</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-white">
            {summary.bestCurrent} days
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            All-time record: {summary.bestEver} days
          </p>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Habits</span>
            <Award className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-white">
            {habits.length}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Stored offline locally</span>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open Excel Export & Categories in Settings"
              className="inline-flex items-center gap-1 text-blue-500 hover:underline shrink-0"
            >
              <Settings className="w-3 h-3" />
              <span>Export</span>
            </button>
          </div>
        </div>
      </div>

      {/* View Bar + Quick New Habit CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Habits view mode"
          className="inline-flex max-w-full overflow-x-auto items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08]"
        >
          {(
            [
              { id: 'all', label: 'All Views' },
              { id: 'board', label: 'Routine Board' },
              { id: 'matrix', label: 'Matrix & Heatmaps' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={habitSubView === tab.id}
              onClick={() => setHabitSubView(tab.id)}
              className={`min-h-[34px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                habitSubView === tab.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* Create / Edit Habit Form (Expanded with Icon, 16 Colors, Flexible Schedules, & Multi-Routine Builder) */}
      {showForm && (
        <form
          onSubmit={handleFormSubmit}
          className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5 shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.07] pb-3">
            <div className="flex items-center gap-2.5">
              <span
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: `${getHabitColorHex(formAccent)}22`,
                  color: getHabitColorHex(formAccent),
                }}
              >
                <HabitIconGlyph name={formIcon} className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {editingHabitId ? 'Edit Habit' : 'Create New Habit'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Choose custom days, specific calendar dates, routines, color, and icon
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingHabitId(null);
              }}
              aria-label="Close habit form"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Name + Tracking Type + Schedule Type */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Habit Title
              </label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., Skincare, Sleep, Deep Study, Vitamins"
                required
                autoFocus
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Tracking Mode
              </label>
              <select
                aria-label="Habit tracking mode"
                value={formType}
                onChange={(e) => setFormType(e.target.value as HabitType)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="boolean">Check-off (Done / Routines)</option>
                <option value="measurable">Measurable Target</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Schedule Frequency
              </label>
              <select
                aria-label="Habit frequency"
                value={formFreq}
                onChange={(e) => setFormFreq(e.target.value as HabitFrequency)}
                className="w-full min-h-[40px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="daily">Daily (Every day)</option>
                <option value="weekdays">Weekdays (Mon – Fri)</option>
                <option value="specific_days">Specific Days of Week (e.g. Mon, Tue, Wed)</option>
                <option value="times_per_week">Custom Frequency (X times per week)</option>
                <option value="specific_dates">Specific / Random Calendar Dates</option>
                <option value="weekly">Weekly (Once a week)</option>
              </select>
            </div>
          </div>

          {/* Conditional Schedule Options */}
          {formFreq === 'specific_days' && (
            <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#111318] p-3.5 space-y-2">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Select Scheduled Days
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {WEEKDAY_TOGGLES.map((wd) => {
                  const active = formDaysOfWeek.includes(wd.day);
                  return (
                    <button
                      key={wd.day}
                      type="button"
                      onClick={() => handleToggleDayOfWeek(wd.day)}
                      aria-label={wd.label}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white dark:bg-[#171A21] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      {wd.short}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {formFreq === 'times_per_week' && (
            <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#111318] p-3.5 flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Weekly Goal:
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFormTimesPerWeek(n)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                      formTimesPerWeek === n
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-[#171A21] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                times per week (any days)
              </span>
            </div>
          )}

          {formFreq === 'specific_dates' && (
            <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#111318] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    Pick Specific or Random Calendar Dates ({formSpecificDates.length} selected)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Click dates below to include or remove them from this habit&apos;s schedule
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171A21] px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerMonth((prev) =>
                        prev.month === 1
                          ? { year: prev.year - 1, month: 12 }
                          : { year: prev.year, month: prev.month - 1 },
                      )
                    }
                    aria-label="Previous month"
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                    {MONTH_LABELS[pickerMonth.month - 1]} {pickerMonth.year}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPickerMonth((prev) =>
                        prev.month === 12
                          ? { year: prev.year + 1, month: 1 }
                          : { year: prev.year, month: prev.month + 1 },
                      )
                    }
                    aria-label="Next month"
                    className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-w-xs">
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-slate-400 mb-1">
                  {WEEKDAY_LABELS.map((lbl) => (
                    <span key={lbl}>{lbl.slice(0, 2)}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthGridCells.map((ymd, idx) => {
                    if (!ymd) return <span key={`blank-${idx}`} className="h-8" />;
                    const selected = formSpecificDates.includes(ymd);
                    const dayNum = Number(ymd.slice(8, 10));
                    return (
                      <button
                        key={ymd}
                        type="button"
                        onClick={() => handleToggleSpecificDate(ymd)}
                        className={`h-8 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : ymd === todayYmd
                              ? 'border border-blue-500/50 text-blue-500 hover:bg-blue-500/10'
                              : 'bg-white dark:bg-[#171A21] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formSpecificDates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {formSpecificDates.map((ymd) => (
                    <span
                      key={ymd}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[11px] font-medium"
                    >
                      <span>{formatDayHeadingFromYmd(ymd)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleSpecificDate(ymd)}
                        aria-label={`Remove ${ymd}`}
                        className="hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Measurable Target fields */}
          {formType === 'measurable' && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600 dark:text-slate-400">
                  Daily Target:
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={formTargetValue}
                  onChange={(e) => setFormTargetValue(e.target.value)}
                  className="w-24 min-h-[36px] px-2.5 py-1 text-xs rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600 dark:text-slate-400">Unit:</label>
                <input
                  type="text"
                  value={formUnit}
                  onChange={(e) => setFormUnit(e.target.value)}
                  placeholder="hours, mins, pages..."
                  className="w-40 min-h-[36px] px-2.5 py-1 text-xs rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {/* Time-of-Day / Multiple Daily Routines */}
          <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#111318] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Daily Occurrences & Routine Schedule
              </p>

              {formType === 'boolean' && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setFormOccurrenceMode('single')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      formOccurrenceMode === 'single'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Once per day
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormOccurrenceMode('multiple')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                      formOccurrenceMode === 'multiple'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Multiple routines / day
                  </button>
                </div>
              )}
            </div>

            {formOccurrenceMode === 'single' || formType === 'measurable' ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 dark:text-slate-400">Time of day:</label>
                  <select
                    value={formTimeOfDay}
                    onChange={(e) => setFormTimeOfDay(e.target.value as HabitTimeOfDay)}
                    className="min-h-[34px] px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200"
                  >
                    <option value="anytime">Anytime</option>
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon / Daytime</option>
                    <option value="evening">Evening</option>
                    <option value="night">Nighttime</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-slate-500 dark:text-slate-400">
                    Start (24h):
                  </label>
                  <input
                    type="time"
                    value={formScheduledTime}
                    onChange={(e) => setFormScheduledTime(e.target.value)}
                    className="min-h-[34px] px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200"
                  />
                  <label className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                    End:
                  </label>
                  <input
                    type="time"
                    value={formEndTime}
                    onChange={(e) => setFormEndTime(e.target.value)}
                    className="min-h-[34px] px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200"
                  />
                </div>
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Excel Category:
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="flex-1 min-h-[34px] px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      {!categories.includes(formCategory) && formCategory && (
                        <option value={formCategory}>{formCategory}</option>
                      )}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Tags:
                    </label>
                    <input
                      type="text"
                      value={formTags}
                      onChange={(e) => setFormTags(e.target.value)}
                      placeholder="morning, wellness"
                      className="flex-1 min-h-[34px] px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] text-slate-800 dark:text-slate-200"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                    Presets:
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormRoutineSlots([
                        {
                          id: `slot-${generateId()}`,
                          label: 'Daytime Routine',
                          timeOfDay: 'afternoon',
                          scheduledTime: '10:00',
                        },
                        {
                          id: `slot-${generateId()}`,
                          label: 'Nighttime Routine',
                          timeOfDay: 'night',
                          scheduledTime: '21:30',
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  >
                    Daytime & Nighttime
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormRoutineSlots([
                        {
                          id: `slot-${generateId()}`,
                          label: 'Morning',
                          timeOfDay: 'morning',
                          scheduledTime: '08:00',
                        },
                        {
                          id: `slot-${generateId()}`,
                          label: 'Afternoon',
                          timeOfDay: 'afternoon',
                          scheduledTime: '14:00',
                        },
                        {
                          id: `slot-${generateId()}`,
                          label: 'Night',
                          timeOfDay: 'night',
                          scheduledTime: '21:00',
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  >
                    Morning, Afternoon & Night
                  </button>
                </div>

                <div className="space-y-2">
                  {formRoutineSlots.map((slot, sIdx) => (
                    <div
                      key={slot.id}
                      className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#171A21] p-2 rounded-lg border border-slate-200/80 dark:border-white/[0.07]"
                    >
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) =>
                          setFormRoutineSlots((prev) =>
                            prev.map((item, idx) =>
                              idx === sIdx ? { ...item, label: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Routine name (e.g., Daytime Routine)"
                        className="flex-1 min-w-[140px] min-h-[34px] px-2.5 py-1 text-xs bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-md text-slate-900 dark:text-slate-100"
                      />
                      <select
                        value={slot.timeOfDay}
                        onChange={(e) =>
                          setFormRoutineSlots((prev) =>
                            prev.map((item, idx) =>
                              idx === sIdx
                                ? { ...item, timeOfDay: e.target.value as HabitTimeOfDay }
                                : item,
                            ),
                          )
                        }
                        className="min-h-[34px] px-2 py-1 text-xs bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-md text-slate-800 dark:text-slate-200"
                      >
                        <option value="morning">Morning</option>
                        <option value="afternoon">Afternoon / Daytime</option>
                        <option value="evening">Evening</option>
                        <option value="night">Nighttime</option>
                        <option value="anytime">Anytime</option>
                      </select>
                      <input
                        type="time"
                        value={slot.scheduledTime || ''}
                        onChange={(e) =>
                          setFormRoutineSlots((prev) =>
                            prev.map((item, idx) =>
                              idx === sIdx ? { ...item, scheduledTime: e.target.value } : item,
                            ),
                          )
                        }
                        className="min-h-[34px] px-2 py-1 text-xs bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-md text-slate-800 dark:text-slate-200"
                      />
                      {formRoutineSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFormRoutineSlots((prev) => prev.filter((_, idx) => idx !== sIdx))
                          }
                          aria-label="Remove routine slot"
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setFormRoutineSlots((prev) => [
                      ...prev,
                      {
                        id: `slot-${generateId()}`,
                        label: `Routine ${prev.length + 1}`,
                        timeOfDay: 'anytime',
                        scheduledTime: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add another routine time</span>
                </button>
              </div>
            )}
          </div>

          {/* Color Palette (16 Swatches) & Icon Picker */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Color ({HABIT_COLORS.find((c) => c.id === formAccent)?.label || formAccent})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {HABIT_COLORS.map((c) => {
                  const selected = formAccent === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setFormAccent(c.id)}
                      title={c.label}
                      aria-label={`Color ${c.label}`}
                      style={{ backgroundColor: c.hex }}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-[#171A21] scale-110'
                          : 'opacity-80 hover:opacity-100 hover:scale-105'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Icon ({HABIT_ICONS.find((i) => i.id === formIcon)?.label || 'Sparkles'})
              </p>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {HABIT_ICONS.map((iconOpt) => {
                  const IconComp = iconOpt.component;
                  const active = formIcon === iconOpt.id;
                  const hex = getHabitColorHex(formAccent);
                  return (
                    <button
                      key={iconOpt.id}
                      type="button"
                      onClick={() => setFormIcon(iconOpt.id)}
                      title={iconOpt.label}
                      aria-label={`Icon ${iconOpt.label}`}
                      style={
                        active
                          ? { backgroundColor: `${hex}22`, borderColor: hex, color: hex }
                          : undefined
                      }
                      className={`h-8 rounded-lg border flex items-center justify-center transition-colors ${
                        active
                          ? ''
                          : 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50 dark:bg-[#111318] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1 border-t border-slate-200/80 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingHabitId(null);
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!formTitle.trim()}
              className="min-h-[38px] px-5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 transition-colors"
            >
              {editingHabitId ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      )}

      {/* SCHEDULE & ROUTINE BOARD (Habits, Multi-Routines & Tasks Together) */}
      {(habitSubView === 'all' || habitSubView === 'board') && (
        <section
          aria-label="Daily Routine and Task Board"
          className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Schedule & Routine Board
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {formatDayHeadingFromYmd(boardYmd)} · {boardData.doneCheckpoints}/
                {boardData.totalCheckpoints} routines · {boardData.doneTasks}/{boardData.totalTasks}{' '}
                tasks due
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#111318] overflow-hidden">
              <button
                type="button"
                onClick={() => setBoardYmd((d) => addDaysToYmd(d, -1))}
                aria-label="Previous day"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setBoardYmd(todayYmd)}
                className="px-3 py-1.5 text-xs font-medium border-x border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                {boardYmd === todayYmd ? 'Today' : 'Go to Today'}
              </button>
              <button
                type="button"
                onClick={() => setBoardYmd((d) => addDaysToYmd(d, 1))}
                aria-label="Next day"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {boardData.totalCheckpoints === 0 && boardData.totalTasks === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No habits or tasks scheduled for {formatDayHeadingFromYmd(boardYmd)}.
            </div>
          ) : (
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {TIME_LANES.map((lane) => {
                const laneData = boardData.lanes.get(lane.id);
                if (!laneData || (laneData.habits.length === 0 && laneData.tasks.length === 0)) {
                  return null;
                }
                const LaneIcon = lane.icon;

                return (
                  <div
                    key={lane.id}
                    className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/50 dark:bg-[#13161D] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <LaneIcon className={`w-4 h-4 ${lane.iconColor}`} />
                        <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {lane.label}
                        </h3>
                      </div>
                      <span className="text-[11px] tabular-nums text-slate-400">
                        {laneData.habits.length + laneData.tasks.length}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {laneData.habits.map((item) => {
                        const colorHex = getHabitColorHex(item.habit.accent);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              if (item.slot) {
                                onToggleHabitSlot(item.habit.id, boardYmd, item.slot.id);
                              } else {
                                handleDayCellClick(item.habit, boardYmd);
                              }
                            }}
                            className={`w-full min-h-[44px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2.5 transition-colors ${
                              item.isDone
                                ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                                : 'border-slate-200/80 dark:border-white/[0.07] bg-white dark:bg-[#171A21] hover:border-blue-500/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <HabitCircleGlyph
                                status={
                                  item.isDone
                                    ? 'complete'
                                    : item.isPartial
                                      ? 'partial'
                                      : 'none'
                                }
                                accent={item.habit.accent}
                                ratio={item.ratio}
                                size={18}
                              />
                              <HabitIconGlyph
                                name={item.habit.icon}
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: colorHex }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <p
                                    className={`text-xs font-medium truncate ${
                                      item.isDone
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {item.habit.title}
                                  </p>
                                  {item.partialBadge && (
                                    <span
                                      style={{
                                        color: colorHex,
                                        borderColor: `${colorHex}55`,
                                        backgroundColor: `${colorHex}15`,
                                      }}
                                      className="px-1.5 py-0.5 rounded border text-[10px] font-mono tabular-nums font-semibold shrink-0"
                                    >
                                      {item.partialBadge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {item.subtitle}
                                  {item.doneClock ? ` · Done ${item.doneClock}` : ''}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-mono tabular-nums shrink-0 ${
                                item.isHot
                                  ? 'text-amber-500 font-semibold'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                              title={item.isHot ? 'Hot streak (3+ days)' : 'Routine streak'}
                            >
                              <Flame className={`w-3 h-3 ${item.isHot ? 'fill-current' : ''}`} />
                              <span>{item.streakDays}d</span>
                            </span>
                          </button>
                        );
                      })}

                      {laneData.tasks.map(({ task, folderTitle }) => {
                        const done = task.status === 'completed';
                        return (
                          <div
                            key={`board-task-${task.id}`}
                            className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-white dark:bg-[#171A21] flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => onToggleTaskComplete(task)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                            >
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border-2 shrink-0 ${
                                  done
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'border-slate-300 dark:border-zinc-600'
                                }`}
                              >
                                {done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </span>
                              <div className="min-w-0">
                                <p
                                  className={`text-xs font-medium truncate ${
                                    done
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {task.title}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  Task · {folderTitle}
                                </p>
                              </div>
                            </button>

                            {!done && (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectFocusItem(
                                    {
                                      id: `${task.source}:${task.id}`,
                                      title: task.title,
                                      projectLabel: folderTitle,
                                      source: task.parentId
                                        ? 'google-subtask'
                                        : task.source === 'google'
                                          ? 'google-task'
                                          : 'custom-task',
                                      priority: task.priority,
                                      googleTaskListId:
                                        task.source === 'google' ? task.listId : undefined,
                                      googleTaskId:
                                        task.source === 'google' ? task.id : undefined,
                                    },
                                    true,
                                  )
                                }
                                aria-label={`Start focus on ${task.title}`}
                                className="p-1.5 rounded-md text-blue-500 hover:bg-blue-500/12 shrink-0"
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Weekly Habit Matrix (Mon - Sun) */}
      {(habitSubView === 'all' || habitSubView === 'matrix') && (
        <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Weekly Habit Matrix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {weekRangeLabel} · Dashed circles indicate rest days outside a habit&apos;s custom
                schedule
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#111318] overflow-hidden">
              <button
                type="button"
                onClick={() => shiftWeek(-1)}
                aria-label="Previous week"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekAnchor(getMondayOfWeek(new Date()))}
                className="px-3 py-1.5 text-xs font-medium border-x border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => shiftWeek(1)}
                aria-label="Next week"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {habits.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No habits yet
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                {/* Matrix Header */}
                <div className="grid grid-cols-[minmax(190px,2fr)_80px_repeat(7,minmax(44px,1fr))_120px] items-center px-5 py-2.5 border-b border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#1D212B]/65 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <div>Habit</div>
                  <div className="text-center">Streak</div>
                  {weekDays.map((wd) => {
                    const isToday = wd.ymd === todayYmd;
                    return (
                      <div
                        key={wd.ymd}
                        className={`text-center ${
                          isToday ? 'text-blue-500 font-semibold' : ''
                        }`}
                      >
                        <div>{wd.label}</div>
                        <div className="tabular-nums text-[10px] opacity-80">
                          {getManilaParts(wd.date).day}
                        </div>
                      </div>
                    );
                  })}
                  <div className="text-right">Actions</div>
                </div>

                {/* Matrix Rows */}
                <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {habits.map((habit) => {
                    const streaks = getHabitStreaks(habit);
                    const todayStatus = getHabitDayStatus(habit, todayYmd);
                    const isMeasurable =
                      habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
                    const slots = !isMeasurable && habit.routineSlots ? habit.routineSlots : [];
                    const hasMultiSlots = slots.length > 1;
                    const showHistory = expandedHistoryId === habit.id;
                    const colorHex = getHabitColorHex(habit.accent);
                    const historyDates = Object.entries(habit.completions)
                      .filter(([ymd]) => getHabitDayStatus(habit, ymd).status !== 'none')
                      .sort((a, b) => b[0].localeCompare(a[0]));

                    return (
                      <div key={habit.id}>
                        <div className="grid grid-cols-[minmax(190px,2fr)_80px_repeat(7,minmax(44px,1fr))_120px] items-center min-h-[54px] px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-white/[0.025] transition-colors">
                          <div className="min-w-0 pr-3">
                            <div className="flex items-center gap-2">
                              <HabitIconGlyph
                                name={habit.icon}
                                className="w-4 h-4 shrink-0"
                                style={{ color: colorHex }}
                              />
                              <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {habit.title}
                              </span>
                            </div>
                            <p className="mt-0.5 pl-6 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {isMeasurable
                                ? `Actual ${todayStatus.value} / Target ${habit.targetValue} ${habit.unit || ''} · ${formatHabitScheduleLabel(habit)}`
                                : formatHabitScheduleLabel(habit)}
                              {(todayStatus.entry?.startTime ||
                                todayStatus.entry?.endTime ||
                                todayStatus.entry?.durationMin) && (
                                <span className="ml-1.5 font-mono text-[10px] text-blue-600 dark:text-blue-400">
                                  · {todayStatus.entry?.startDate &&
                                  todayStatus.entry.startDate !== todayYmd
                                    ? `${todayStatus.entry.startDate.slice(5)} `
                                    : 'Today '}
                                  {todayStatus.entry?.startTime || '--:--'}
                                  {todayStatus.entry?.endTime
                                    ? `–${
                                        todayStatus.entry?.startDate &&
                                        todayStatus.entry.startDate !== todayYmd &&
                                        (todayStatus.entry.endDate || todayYmd) !==
                                          todayStatus.entry.startDate
                                          ? `${(todayStatus.entry.endDate || todayYmd).slice(5)} `
                                          : ''
                                      }${todayStatus.entry.endTime}`
                                    : ''}
                                  {todayStatus.entry?.durationMin
                                    ? ` (${todayStatus.entry.durationMin}m)`
                                    : ''}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-col items-center justify-center">
                            <div
                              className={`flex items-center justify-center gap-1 text-xs font-semibold tabular-nums ${getHabitColorTextClass(
                                habit.accent,
                              )}`}
                              title={streaks.isHot ? 'Hot streak (3+ days)' : 'Current streak'}
                            >
                              <Flame
                                className={`w-3.5 h-3.5 ${streaks.isHot ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                              <span>{streaks.currentStreak}d</span>
                            </div>
                            {todayStatus.status === 'partial' && (
                              <span
                                style={{ color: colorHex }}
                                className="text-[10px] font-mono tabular-nums font-medium leading-tight mt-0.5"
                              >
                                {todayStatus.value}/{todayStatus.target} today
                              </span>
                            )}
                          </div>

                          {weekDays.map((wd) => {
                            const dayStatus = getHabitDayStatus(habit, wd.ymd);
                            const isToday = wd.ymd === todayYmd;
                            const isScheduled = isHabitScheduledOnDate(habit, wd.ymd);

                            return (
                              <div key={wd.ymd} className="flex flex-col items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() => handleDayCellClick(habit, wd.ymd)}
                                  title={
                                    isMeasurable
                                      ? `${wd.ymd}: ${dayStatus.value}/${dayStatus.target} ${habit.unit || ''} (${dayStatus.status})`
                                      : hasMultiSlots
                                        ? `${wd.ymd}: ${dayStatus.value}/${dayStatus.target} routines`
                                        : `${wd.ymd}: ${
                                            dayStatus.status === 'complete'
                                              ? `Completed${dayStatus.entry?.completedAt ? ` at ${formatTimeShort(dayStatus.entry.completedAt)}` : ''}`
                                              : isScheduled
                                                ? 'Scheduled'
                                                : 'Rest day'
                                          }`
                                  }
                                  aria-label={`${habit.title} on ${wd.ymd}`}
                                  className={`p-1.5 rounded-full transition-colors ${
                                    isToday
                                      ? 'ring-1 ring-blue-500/40 bg-blue-500/5'
                                      : 'hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <HabitCircleGlyph
                                    status={dayStatus.status}
                                    accent={habit.accent}
                                    ratio={dayStatus.ratio}
                                    size={22}
                                    dashed={!isScheduled}
                                  />
                                </button>
                                {(isMeasurable || hasMultiSlots) && dayStatus.value > 0 && (
                                  <span
                                    style={dayStatus.status === 'partial' ? { color: colorHex } : undefined}
                                    className={`text-[10px] tabular-nums leading-none mt-0.5 ${
                                      dayStatus.status === 'partial'
                                        ? 'font-mono font-semibold'
                                        : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                  >
                                    {hasMultiSlots
                                      ? `${dayStatus.value}/${dayStatus.target}`
                                      : `${dayStatus.value}/${dayStatus.target}`}
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onSelectFocusItem(
                                  {
                                    id: `habit:${habit.id}`,
                                    title: habit.title,
                                    projectLabel: 'Habits',
                                    source: 'habit',
                                    habitId: habit.id,
                                    category: habit.category || 'Health',
                                    tags: habit.tags,
                                  },
                                  true,
                                )
                              }
                              title={`Start timer for ${habit.title}`}
                              aria-label={`Start timer for ${habit.title}`}
                              className="p-2 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-500/15 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHistoryId(showHistory ? null : habit.id)
                              }
                              title="Log history"
                              aria-label={`History for ${habit.title}`}
                              className={`p-2 rounded-md hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors ${
                                showHistory ? 'text-blue-500' : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(habit)}
                              title="Edit habit"
                              aria-label={`Edit ${habit.title}`}
                              className="p-2 rounded-md text-slate-400 dark:text-slate-500 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingHabit(habit)}
                              title="Delete habit"
                              aria-label={`Delete ${habit.title}`}
                              className="p-2 rounded-md text-slate-400 dark:text-slate-500 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {hasMultiSlots && (
                          <div className="px-5 pb-3 pl-11 flex flex-wrap items-center gap-2">
                            {slots.map((slot) => {
                              const slotStreak = getHabitSlotStreaks(habit, slot.id);
                              const doneToday = todayStatus.completedSlotIds.includes(slot.id);
                              const doneTodayAt = doneToday
                                ? getHabitSlotCompletedAt(habit, todayYmd, slot.id)
                                : undefined;
                              return (
                                <button
                                  key={`matrix-slot-${habit.id}-${slot.id}`}
                                  type="button"
                                  onClick={() => onToggleHabitSlot(habit.id, todayYmd, slot.id)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] transition-colors ${
                                    doneToday
                                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                      : 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#13161D] text-slate-600 dark:text-slate-300 hover:border-blue-500/40'
                                  }`}
                                >
                                  <span className="font-medium">{slot.label}</span>
                                  {slot.scheduledTime && (
                                    <span className="font-mono text-[10px] opacity-70">
                                      {formatClockTime12h(slot.scheduledTime)}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-0.5 font-mono tabular-nums font-semibold ${
                                      slotStreak.isHot
                                        ? 'text-amber-500'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    <Flame
                                      className={`w-3 h-3 ${slotStreak.isHot ? 'fill-current' : ''}`}
                                    />
                                    {slotStreak.currentStreak}d
                                    {slotStreak.isHot ? ' Hot' : ''}
                                  </span>
                                  {doneTodayAt && (
                                    <span className="text-[10px] opacity-75 font-mono">
                                      · {formatTimeShort(doneTodayAt)}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {showHistory && (
                          <div className="px-6 py-3 bg-slate-50/60 dark:bg-[#13161D] border-t border-slate-100 dark:border-white/[0.06]">
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                              Completion History ({historyDates.length})
                            </p>
                            {historyDates.length === 0 ? (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                No completions recorded yet.
                              </p>
                            ) : (
                              <ul className="max-h-40 overflow-y-auto space-y-1.5 text-xs">
                                {historyDates.slice(0, 14).map(([ymd, entry]) => {
                                  const st = getHabitDayStatus(habit, ymd);
                                  const slotDetails =
                                    hasMultiSlots
                                      ? slots
                                          .filter((s) => st.completedSlotIds.includes(s.id))
                                          .map((s) => {
                                            const t = getHabitSlotCompletedAt(habit, ymd, s.id);
                                            return `${s.label}${t ? ` (${formatTimeShort(t)})` : ''}`;
                                          })
                                          .join(', ')
                                      : '';
                                  return (
                                    <li
                                      key={ymd}
                                      className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300"
                                    >
                                      <span>
                                        {formatDayHeadingFromYmd(ymd)}
                                        {isMeasurable
                                          ? ` · ${st.value}/${st.target} ${habit.unit || ''} (${st.status === 'complete' ? '100%' : 'Partial'})`
                                          : hasMultiSlots
                                            ? ` · ${st.value}/${st.target} routines${slotDetails ? ` — ${slotDetails}` : ''}`
                                            : ''}
                                      </span>
                                      <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                                        Done {formatLocalDateTime(entry.completedAt)}
                                        {entry.calendarEventId
                                          ? ` · Calendar (${entry.syncTimeMode === 'actual' ? 'Actual' : entry.syncTimeMode === 'scheduled' ? 'Scheduled' : 'All-day'})`
                                          : ''}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Time-of-Day Schedule Heatmaps (Morning / Afternoon / Evening / Nighttime) */}
      {(habitSubView === 'all' || habitSubView === 'matrix') && scheduleHeatmaps.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Time-of-Day Routine Heatmaps ({heatmapYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track daily consistency & streaks for Morning, Afternoon, Evening, and Nighttime
                schedules · Click a dot to inspect that day
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#171A21] overflow-hidden">
              <button
                type="button"
                onClick={() => setHeatmapYear((y) => y - 1)}
                aria-label="Previous year for schedule heatmaps"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 border-x border-slate-200 dark:border-white/[0.09]">
                {heatmapYear}
              </span>
              <button
                type="button"
                onClick={() => setHeatmapYear((y) => y + 1)}
                aria-label="Next year for schedule heatmaps"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {scheduleHeatmaps.map(
              ({ lane, streak, dayStatusMap, yearPerfectCount, yearPartialCount, consistencyPct }) => {
                const LaneIcon = lane.icon;
                return (
                  <div
                    key={`schedule-heatmap-${lane.id}`}
                    className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <LaneIcon className={`w-4 h-4 shrink-0 ${lane.iconColor}`} />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {lane.label}
                        </h3>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          · {streak.configuredCount} routine
                          {streak.configuredCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            streak.isHot ? 'text-amber-500' : lane.iconColor
                          }`}
                        >
                          <Flame className={`w-3.5 h-3.5 ${streak.isHot ? 'fill-current' : ''}`} />
                          <span>
                            {streak.currentStreak}d streak{streak.isHot ? ' · Hot' : ''}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {yearPerfectCount} full
                          {yearPartialCount > 0 ? ` · ${yearPartialCount} partial` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto pb-1">
                      <div className="inline-block min-w-max">
                        <div className="flex gap-[3px] mb-1 pl-6 h-4 items-end">
                          {yearColumns.map((col) => (
                            <div
                              key={`sm-${lane.id}-${col.weekIdx}`}
                              className="w-[11px] text-[9px] text-slate-400 dark:text-slate-500 whitespace-nowrap overflow-visible"
                            >
                              {col.monthLabel || ''}
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-1.5">
                          <div className="flex flex-col justify-between text-[9px] text-slate-400 dark:text-slate-500 py-0.5 w-5 shrink-0">
                            <span>M</span>
                            <span>W</span>
                            <span>F</span>
                            <span>S</span>
                          </div>

                          <div className="flex gap-[3px]">
                            {yearColumns.map((col) => (
                              <div key={`${lane.id}-${col.weekIdx}`} className="flex flex-col gap-[3px]">
                                {col.days.map((day) => {
                                  if (!day.inYear) {
                                    return (
                                      <span
                                        key={day.ymd}
                                        className="w-[11px] h-[11px] inline-block"
                                      />
                                    );
                                  }

                                  const st = dayStatusMap.get(day.ymd);
                                  const isFuture = day.ymd > todayYmd;
                                  const isToday = day.ymd === todayYmd;
                                  const status = st?.status || 'none';
                                  const ratio = st?.ratio || 0;
                                  const deg = Math.round(Math.max(0.2, Math.min(0.85, ratio)) * 360);
                                  const isRestDay = (st?.scheduled || 0) === 0 && status === 'none';

                                  const hoverSummary = isFuture
                                    ? `${formatDayHeadingFromYmd(day.ymd)} · Upcoming (${st?.scheduled || 0} scheduled)`
                                    : st && st.scheduled > 0
                                      ? `${formatDayHeadingFromYmd(day.ymd)} · ${st.completed}/${st.scheduled} ${lane.label} (${Math.round(st.ratio * 100)}%)`
                                      : status === 'complete'
                                        ? `${formatDayHeadingFromYmd(day.ymd)} · Completed (${st?.completed || 1})`
                                        : `${formatDayHeadingFromYmd(day.ymd)} · Rest day`;

                                  return (
                                    <button
                                      key={day.ymd}
                                      type="button"
                                      onClick={() => {
                                        setBoardYmd(day.ymd);
                                        if (habitSubView === 'matrix') {
                                          setHabitSubView('all');
                                        }
                                      }}
                                      onMouseEnter={() =>
                                        setHoveredScheduleCell({
                                          lane: lane.id,
                                          text: hoverSummary,
                                        })
                                      }
                                      onMouseLeave={() => setHoveredScheduleCell(null)}
                                      aria-label={`${lane.label} ${day.ymd}: ${status}`}
                                      style={{
                                        backgroundColor:
                                          status === 'complete' ? lane.hex : undefined,
                                        backgroundImage:
                                          status === 'partial'
                                            ? `conic-gradient(${lane.hex} ${deg}deg, transparent ${deg}deg)`
                                            : undefined,
                                        borderColor:
                                          status === 'partial' ? lane.hex : undefined,
                                      }}
                                      className={`w-[11px] h-[11px] rounded-full transition-transform hover:scale-125 ${
                                        status === 'none'
                                          ? isFuture || isRestDay
                                            ? 'bg-slate-100 dark:bg-[#1C202A] opacity-65'
                                            : 'bg-slate-200 dark:bg-[#242936]'
                                          : status === 'partial'
                                            ? 'border'
                                            : ''
                                      } ${isToday ? 'ring-1 ring-blue-400 ring-offset-1 dark:ring-offset-[#171A21]' : ''}`}
                                    />
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 min-h-[16px]">
                      <span className="truncate pr-2">
                        {hoveredScheduleCell?.lane === lane.id
                          ? hoveredScheduleCell.text
                          : `Best streak: ${streak.bestStreak}d · ${consistencyPct}% consistency · ${streak.totalPerfectDays} all-time full days`}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-slate-200 dark:bg-[#242936] inline-block" />
                          <span>None</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full border inline-block"
                            style={{
                              backgroundImage: `conic-gradient(${lane.hex} 180deg, transparent 180deg)`,
                              borderColor: lane.hex,
                            }}
                          />
                          <span>Partial</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full inline-block"
                            style={{ backgroundColor: lane.hex }}
                          />
                          <span>100%</span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              },
            )}
          </div>
        </section>
      )}

      {/* Individual Habit Year Dot-Matrix Heatmaps */}
      {(habitSubView === 'all' || habitSubView === 'matrix') && habits.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Annual Dot-Matrix Heatmaps ({heatmapYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Full-year consistency grid per habit & routine slot · Click any dot to update or
                check off that date
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#171A21] overflow-hidden">
              <button
                type="button"
                onClick={() => setHeatmapYear((y) => y - 1)}
                aria-label="Previous year"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 border-x border-slate-200 dark:border-white/[0.09]">
                {heatmapYear}
              </span>
              <button
                type="button"
                onClick={() => setHeatmapYear((y) => y + 1)}
                aria-label="Next year"
                className="p-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {habits.map((habit) => {
              const colorHex = getHabitColorHex(habit.accent);
              const isMeasurable =
                habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
              const slots = !isMeasurable && habit.routineSlots ? habit.routineSlots : [];
              const selectedScope =
                slots.length > 1 &&
                heatmapSlotScope[habit.id] &&
                slots.some((s) => s.id === heatmapSlotScope[habit.id])
                  ? heatmapSlotScope[habit.id]
                  : 'overall';
              const activeSlot =
                selectedScope !== 'overall'
                  ? slots.find((s) => s.id === selectedScope) || null
                  : null;

              const streaks = activeSlot
                ? getHabitSlotStreaks(habit, activeSlot.id)
                : getHabitStreaks(habit);

              const yearCompletedCount = activeSlot
                ? Object.keys(habit.completions).filter(
                    (ymd) =>
                      ymd.startsWith(String(heatmapYear)) &&
                      getHabitDayStatus(habit, ymd).completedSlotIds.includes(activeSlot.id),
                  ).length
                : Object.keys(habit.completions).filter(
                    (ymd) =>
                      ymd.startsWith(String(heatmapYear)) &&
                      getHabitDayStatus(habit, ymd).status === 'complete',
                  ).length;

              const yearPartialCount = activeSlot
                ? 0
                : Object.keys(habit.completions).filter(
                    (ymd) =>
                      ymd.startsWith(String(heatmapYear)) &&
                      getHabitDayStatus(habit, ymd).status === 'partial',
                  ).length;

              return (
                <div
                  key={`heatmap-${habit.id}`}
                  className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <HabitIconGlyph
                          name={habit.icon}
                          className="w-4 h-4 shrink-0"
                          style={{ color: colorHex }}
                        />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {habit.title}
                        </h3>
                        {isMeasurable && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · Today {getHabitDayStatus(habit, todayYmd).value}/{habit.targetValue}{' '}
                            {habit.unit}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          streaks.isHot ? 'text-amber-500' : getHabitColorTextClass(habit.accent)
                        }`}
                      >
                        {streaks.isHot && <Flame className="w-3 h-3 fill-current" />}
                        <span>
                          {streaks.currentStreak}d streak{streaks.isHot ? ' · Hot' : ''}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {yearCompletedCount} done
                        {yearPartialCount > 0 ? ` · ${yearPartialCount} partial` : ''} in{' '}
                        {heatmapYear}
                      </span>
                    </div>
                  </div>

                  {slots.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setHeatmapSlotScope((prev) => ({ ...prev, [habit.id]: 'overall' }))
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                          selectedScope === 'overall'
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#13161D] text-slate-600 dark:text-slate-300 hover:border-blue-500/40'
                        }`}
                      >
                        Overall
                      </button>
                      {slots.map((slot) => {
                        const sStreak = getHabitSlotStreaks(habit, slot.id);
                        const isSelected = selectedScope === slot.id;
                        return (
                          <button
                            key={`hm-scope-${habit.id}-${slot.id}`}
                            type="button"
                            onClick={() =>
                              setHeatmapSlotScope((prev) => ({ ...prev, [habit.id]: slot.id }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                              isSelected
                                ? 'border-blue-500 bg-blue-600 text-white'
                                : 'border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#13161D] text-slate-600 dark:text-slate-300 hover:border-blue-500/40'
                            }`}
                          >
                            <span>{slot.label}</span>
                            <span
                              className={`font-mono tabular-nums text-[10px] ${
                                isSelected
                                  ? 'text-white/90'
                                  : sStreak.isHot
                                    ? 'text-amber-500 font-semibold'
                                    : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {sStreak.currentStreak}d
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Dot-Matrix Year Calendar Grid */}
                  <div className="overflow-x-auto pb-1">
                    <div className="inline-block min-w-max">
                      <div className="flex gap-[3px] mb-1 pl-6 h-4 items-end">
                        {yearColumns.map((col) => (
                          <div
                            key={`m-${col.weekIdx}`}
                            className="w-[11px] text-[9px] text-slate-400 dark:text-slate-500 whitespace-nowrap overflow-visible"
                          >
                            {col.monthLabel || ''}
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-1.5">
                        <div className="flex flex-col justify-between text-[9px] text-slate-400 dark:text-slate-500 py-0.5 w-5 shrink-0">
                          <span>M</span>
                          <span>W</span>
                          <span>F</span>
                          <span>S</span>
                        </div>

                        <div className="flex gap-[3px]">
                          {yearColumns.map((col) => (
                            <div key={col.weekIdx} className="flex flex-col gap-[3px]">
                              {col.days.map((day) => {
                                if (!day.inYear) {
                                  return (
                                    <span
                                      key={day.ymd}
                                      className="w-[11px] h-[11px] inline-block"
                                    />
                                  );
                                }
                                const st = getHabitDayStatus(habit, day.ymd);
                                const isToday = day.ymd === todayYmd;

                                const cellStatus: 'none' | 'partial' | 'complete' = activeSlot
                                  ? st.completedSlotIds.includes(activeSlot.id)
                                    ? 'complete'
                                    : 'none'
                                  : st.status;
                                const deg = Math.round(
                                  Math.max(0.2, Math.min(0.85, st.ratio)) * 360,
                                );

                                const tooltipText = activeSlot
                                  ? `${formatDayHeadingFromYmd(day.ymd)} · ${activeSlot.label}: ${
                                      cellStatus === 'complete' ? 'Completed' : 'Not completed'
                                    }`
                                  : isMeasurable
                                    ? `${formatDayHeadingFromYmd(day.ymd)} · ${st.value}/${st.target} ${habit.unit || ''} (${st.status})`
                                    : st.target > 1
                                      ? `${formatDayHeadingFromYmd(day.ymd)} · ${st.value}/${st.target} routines (${st.status})`
                                      : `${formatDayHeadingFromYmd(day.ymd)} · ${
                                          st.status === 'complete' ? 'Completed' : 'Missed'
                                        }`;

                                return (
                                  <button
                                    key={day.ymd}
                                    type="button"
                                    onClick={() => {
                                      if (activeSlot) {
                                        onToggleHabitSlot(habit.id, day.ymd, activeSlot.id);
                                      } else {
                                        handleDayCellClick(habit, day.ymd);
                                      }
                                    }}
                                    onMouseEnter={() =>
                                      setHoveredCell({
                                        habitId: habit.id,
                                        text: tooltipText,
                                      })
                                    }
                                    onMouseLeave={() => setHoveredCell(null)}
                                    aria-label={`${habit.title}${activeSlot ? ` (${activeSlot.label})` : ''} ${day.ymd}: ${cellStatus}`}
                                    style={{
                                      backgroundColor:
                                        cellStatus === 'complete' ? colorHex : undefined,
                                      backgroundImage:
                                        cellStatus === 'partial'
                                          ? `conic-gradient(${colorHex} ${deg}deg, transparent ${deg}deg)`
                                          : undefined,
                                      borderColor:
                                        cellStatus === 'partial' ? colorHex : undefined,
                                    }}
                                    className={`w-[11px] h-[11px] rounded-full transition-transform hover:scale-125 ${
                                      cellStatus === 'none'
                                        ? 'bg-slate-200 dark:bg-[#242936]'
                                        : cellStatus === 'partial'
                                          ? 'border'
                                          : ''
                                    } ${isToday ? 'ring-1 ring-blue-400 ring-offset-1 dark:ring-offset-[#171A21]' : ''}`}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {slots.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-white/[0.05] text-[11px]">
                      {slots.map((slot) => {
                        const sStreak = getHabitSlotStreaks(habit, slot.id);
                        return (
                          <span
                            key={`hm-slot-${habit.id}-${slot.id}`}
                            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
                          >
                            <span>{slot.label}:</span>
                            <span
                              className={`font-mono tabular-nums font-semibold ${
                                sStreak.isHot
                                  ? 'text-amber-500'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {sStreak.currentStreak}d{sStreak.isHot ? ' Hot' : ''}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 min-h-[16px]">
                    <span>
                      {hoveredCell?.habitId === habit.id
                        ? hoveredCell.text
                        : `Best streak: ${streaks.bestStreak}d · Total: ${streaks.totalCompletions}`}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-slate-200 dark:bg-[#242936] inline-block" />
                        <span>None</span>
                      </span>
                      {(isMeasurable || (slots.length > 1 && !activeSlot)) && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full border inline-block"
                            style={{
                              backgroundImage: `conic-gradient(${colorHex} 180deg, transparent 180deg)`,
                              borderColor: colorHex,
                            }}
                          />
                          <span>Partial</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: colorHex }}
                        />
                        <span>100%</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Multi-Routine Slot Logger Modal */}
      {slotTarget && (
        <div
          onClick={() => setSlotTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-habit-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-sm w-full overflow-hidden shadow-2xl"
          >
            {(() => {
              const liveHabit =
                habits.find((h) => h.id === slotTarget.habit.id) || slotTarget.habit;
              const statusInfo = getHabitDayStatus(liveHabit, slotTarget.ymd);
              const colorHex = getHabitColorHex(liveHabit.accent);
              return (
                <>
                  <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <HabitIconGlyph
                        name={liveHabit.icon}
                        className="w-4 h-4 shrink-0"
                        style={{ color: colorHex }}
                      />
                      <div>
                        <h3
                          id="slot-habit-title"
                          className="text-sm font-semibold text-slate-900 dark:text-white"
                        >
                          {liveHabit.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {formatDayHeadingFromYmd(slotTarget.ymd)} · {statusInfo.value}/
                          {statusInfo.target} completed
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlotTarget(null);
                      }}
                      aria-label="Close routines"
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 space-y-2.5">
                    {(liveHabit.routineSlots || []).map((slot) => {
                      const done = statusInfo.completedSlotIds.includes(slot.id);
                      const slotStreak = getHabitSlotStreaks(liveHabit, slot.id);
                      const doneAt = done
                        ? getHabitSlotCompletedAt(liveHabit, slotTarget.ymd, slot.id)
                        : undefined;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onToggleHabitSlot(liveHabit.id, slotTarget.ymd, slot.id)}
                          className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                            done
                              ? 'border-emerald-500/35 bg-emerald-500/10'
                              : 'border-slate-200 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={
                                done
                                  ? { backgroundColor: colorHex, borderColor: colorHex }
                                  : { borderColor: `${colorHex}80` }
                              }
                              className="w-4 h-4 rounded-full border-2 flex items-center justify-center text-white shrink-0"
                            >
                              {done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <div className="text-left min-w-0">
                              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {slot.label}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                {slot.scheduledTime
                                  ? formatClockTime12h(slot.scheduledTime)
                                  : slot.timeOfDay}
                                {doneAt ? ` · Done ${formatTimeShort(doneAt)}` : ''}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums shrink-0 ${
                              slotStreak.isHot
                                ? 'text-amber-500 font-semibold'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            <Flame
                              className={`w-3 h-3 ${slotStreak.isHot ? 'fill-current' : ''}`}
                            />
                            {slotStreak.currentStreak}d
                          </span>
                        </button>
                      );
                    })}

                    <div className="pt-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleHabitDate(liveHabit.id, slotTarget.ymd);
                          setSlotTarget(null);
                        }}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {statusInfo.status === 'complete' ? 'Clear all' : 'Complete all routines'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlotTarget(null)}
                        className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#242936] text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Measurable Habit Value + Per-Day Start/End Time Logger Modal */}
      <HabitLogModal
        habit={
          measureTarget
            ? habits.find((h) => h.id === measureTarget.habit.id) || measureTarget.habit
            : null
        }
        ymd={measureTarget?.ymd || todayYmd}
        onSave={(habitId, ymd, payload) => {
          if (onLogHabitEntry) {
            onLogHabitEntry(habitId, ymd, payload);
          } else {
            onLogHabitValue(habitId, ymd, payload.value ?? 0);
          }
        }}
        onDeleteLog={onDeleteHabitLog}
        onClear={(habitId, ymd) => {
          if (onClearHabitEntry) {
            onClearHabitEntry(habitId, ymd);
          } else {
            onLogHabitValue(habitId, ymd, 0);
          }
        }}
        onStartTimer={(habit) =>
          onSelectFocusItem(
            {
              id: `habit:${habit.id}`,
              title: habit.title,
              projectLabel: 'Habits',
              source: 'habit',
              habitId: habit.id,
              category: habit.category || 'Health',
              tags: habit.tags,
            },
            true,
          )
        }
        onClose={() => setMeasureTarget(null)}
      />

      {/* Delete Habit Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingHabit)}
        title={`Delete habit "${deletingHabit?.title}"?`}
        description="This removes this habit and its local streak history from Cadence."
        confirmLabel="Delete Habit"
        variant="danger"
        onConfirm={() => {
          if (deletingHabit) onDeleteHabit(deletingHabit.id);
          setDeletingHabit(null);
        }}
        onCancel={() => setDeletingHabit(null)}
      />
    </div>
  );
};
