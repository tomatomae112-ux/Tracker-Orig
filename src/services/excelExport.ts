import * as XLSX from 'xlsx';
import {
  Habit,
  ProcrastinationEntry,
  ProjectFolder,
  ProjectTask,
  SessionRecord,
} from '../types';
import {
  calculateDateTimeDurationMin,
  calculateDurationMin,
  computeHabitLogValue,
  getHabitDurationUnit,
  getHabitTargetCount,
  getLocalTodayYmd,
  normalizeHHMM,
  toYmdDate,
} from '../utils/time';

export const CANDENCE_LOGGER_SHEET_NAME = 'Candence_Logger';

export const CANDENCE_LOGGER_HEADERS_17 = [
  'Record ID',
  'Record Type',
  'Date',
  'Title / Name',
  'Category',
  'Status',
  'Priority',
  'Start Date',
  'Start Time',
  'End Date',
  'End Time',
  'Duration (Min)',
  'Habit Count',
  'Habit Target',
  'Old Planned Date',
  'New Planned Date',
  'Reason / Trigger',
  'Action / Notes',
  'Routed?',
] as const;

export const CANDENCE_LOGGER_HEADERS_EXTENDED = [
  ...CANDENCE_LOGGER_HEADERS_17,
  'Folder',
  'Tags',
] as const;

export const CANDENCE_LOGGER_HEADERS_FULL = [
  'Record ID',
  'Record Type',
  'Date',
  'Title / Name',
  'Category',
  'Status',
  'Folder',
  'Tags',
  'Priority',
  'Start Date',
  'Start Time',
  'End Date',
  'End Time',
  'Planned Duration (Min)',
  'Actual Duration (Min)',
  'Habit Count',
  'Habit Target',
  'Old Planned Date',
  'New Planned Date',
  'Reason / Trigger',
  'Action / Notes',
  'Due Date',
  'Completed Date',
  'Routed?',
  'Year',
  'Month',
] as const;

export type ExportColumnMode =
  | 'full'
  | 'extended19'
  | 'strict17_with_meta_notes'
  | 'strict17';

export interface CandenceLoggerRow {
  recordId: string;
  recordType: 'Task' | 'Habit' | 'Procrastination';
  date: string; // YYYY-MM-DD
  titleName: string;
  category: string;
  status: string;
  priority: string;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endDate: string; // YYYY-MM-DD
  endTime: string; // HH:MM
  durationMin: number | '';
  plannedDurationMin: number | '';
  durationVarianceMin: number | '';
  habitCount: number | '';
  habitTarget: number | '';
  oldPlannedDate: string; // YYYY-MM-DD
  newPlannedDate: string; // YYYY-MM-DD
  reasonTrigger: string;
  actionNotes: string;
  dueDate: string; // YYYY-MM-DD
  completedDate: string; // YYYY-MM-DD
  routed: 'No';
  folder: string;
  tags: string;
  year: string;
  month: string;
}

export interface BuildLoggerOptions {
  folders: ProjectFolder[];
  habits: Habit[];
  procrastinations: ProcrastinationEntry[];
  sessions?: SessionRecord[];
  startDate?: string; // YYYY-MM-DD inclusive
  endDate?: string; // YYYY-MM-DD inclusive
  includeTasks: boolean;
  includeHabits: boolean;
  includeTodayHabits?: boolean; // default true: log every habit entry immediately
  includeProcrastinations: boolean;
  includeCompletedTasks?: boolean;
  columnMode?: ExportColumnMode;
}

function mapPriorityLabel(priority?: ProjectTask['priority']): string {
  switch (priority) {
    case 'high':
      return 'High';
    case 'medium':
      return 'Medium';
    case 'low':
      return 'Low';
    default:
      return 'Medium';
  }
}

export function resolveTaskSpreadsheetStatus(task: ProjectTask): string {
  if (task.workflowStatus) return task.workflowStatus;
  if (task.status === 'completed') return 'Done';
  if (task.kanbanStage === 'in_progress' || task.kanbanStage === 'review') return 'In Progress';
  return 'Not Started';
}

function inDateRange(dateYmd: string, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  if (!dateYmd) return false;
  if (startDate && dateYmd < startDate) return false;
  if (endDate && dateYmd > endDate) return false;
  return true;
}

function extractYearMonth(ymd: string): { year: string; month: string } {
  if (!ymd || !/^\d{4}-\d{2}/.test(ymd)) return { year: '', month: '' };
  return { year: ymd.slice(0, 4), month: ymd.slice(5, 7) };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function computeVariance(
  actual: number | '',
  planned: number | '',
): number | '' {
  if (typeof actual === 'number' && typeof planned === 'number' && planned > 0) {
    return round1(actual - planned);
  }
  return '';
}

export function buildCandenceLoggerRows(options: BuildLoggerOptions): CandenceLoggerRow[] {
  const {
    folders,
    habits,
    procrastinations,
    sessions = [],
    startDate,
    endDate,
    includeTasks,
    includeHabits,
    includeTodayHabits = true,
    includeProcrastinations,
    includeCompletedTasks = true,
  } = options;

  const rows: CandenceLoggerRow[] = [];
  const today = getLocalTodayYmd();

  // Build quick lookup of all tasks by raw ID and source:ID
  const taskLookup = new Map<string, { task: ProjectTask; folderName: string }>();
  for (const folder of folders) {
    const folderName = folder.title || 'Inbox';
    for (const task of folder.tasks) {
      if (task.deletedAt) continue;
      taskLookup.set(task.id, { task, folderName });
      taskLookup.set(`${task.source}:${task.id}`, { task, folderName });
    }
  }

  // Track which task IDs already have at least one exported timer session row
  const tasksWithSessionRows = new Set<string>();

  if (includeTasks) {
    // 1. Export focus timer sessions linked to tasks (including In Progress "Stop & Log" sessions!)
    let fallbackSessionSeq = 1;
    for (const s of sessions) {
      if (s.source === 'habit' || s.taskId?.startsWith('habit:')) {
        // Habit sessions are exported under includeHabits right away
        continue;
      }

      const rowStartDate = toYmdDate(s.startTime) || toYmdDate(s.endTime) || today;
      const rowEndDate = toYmdDate(s.endTime) || rowStartDate;
      const date = rowEndDate;
      if (!inDateRange(date, startDate, endDate) && !inDateRange(rowStartDate, startDate, endDate)) {
        continue;
      }

      const matched = s.taskId ? taskLookup.get(s.taskId) : undefined;

      if (matched && !includeCompletedTasks && matched.task.status === 'completed') {
        continue;
      }

      const task = matched?.task;
      if (task) {
        tasksWithSessionRows.add(task.id);
        tasksWithSessionRows.add(`${task.source}:${task.id}`);
      }

      const startTime = normalizeHHMM(s.startTime);
      const endTime = normalizeHHMM(s.endTime);
      const actualMin =
        s.durationSeconds > 0
          ? round1(s.durationSeconds / 60)
          : calculateDateTimeDurationMin(rowStartDate, startTime, rowEndDate, endTime);
      const plannedMin: number | '' =
        typeof s.plannedDurationMin === 'number' && s.plannedDurationMin > 0
          ? Math.round(s.plannedDurationMin)
          : typeof task?.plannedDurationMin === 'number' && task.plannedDurationMin > 0
            ? Math.round(task.plannedDurationMin)
            : '';

      const status = task
        ? task.status === 'completed'
          ? 'Done'
          : 'In Progress'
        : 'In Progress';

      const dueDate = toYmdDate(task?.due);
      const completedDate =
        task?.status === 'completed' ? toYmdDate(task.completedAt || s.endTime) : '';
      const { year, month } = extractYearMonth(date);

      const modeTag = `Timer: ${s.timerMode === 'pomodoro' ? 'Pomodoro' : s.timerMode === 'countdown' ? 'Countdown' : 'Stopwatch'}`;
      const combinedNotes = [task?.notes?.trim(), `[${modeTag}]`]
        .filter(Boolean)
        .join(' ');

      const recordId = task?.recordId
        ? `${task.recordId}-S${String(fallbackSessionSeq).padStart(2, '0')}`
        : `SES-${String(fallbackSessionSeq).padStart(4, '0')}`;
      fallbackSessionSeq += 1;

      rows.push({
        recordId,
        recordType: 'Task',
        date,
        titleName: task?.title || s.taskTitle,
        category: s.excelCategory?.trim() || task?.category?.trim() || 'Uncategorized',
        status,
        priority: mapPriorityLabel(task?.priority),
        startDate: rowStartDate,
        startTime,
        endDate: rowEndDate,
        endTime,
        durationMin: actualMin,
        plannedDurationMin: plannedMin,
        durationVarianceMin: computeVariance(actualMin, plannedMin),
        habitCount: '',
        habitTarget: '',
        oldPlannedDate: '',
        newPlannedDate: '',
        reasonTrigger: '',
        actionNotes: combinedNotes,
        dueDate,
        completedDate,
        routed: 'No',
        folder: matched?.folderName || s.category || 'Inbox',
        tags: (s.tags || task?.tags || []).filter(Boolean).join(', '),
        year,
        month,
      });
    }

    // 2. Export task-level rows for tasks that do NOT yet have a timer session row
    let fallbackTaskSeq = 1;
    for (const folder of folders) {
      const folderName = folder.title || 'Inbox';
      for (const task of folder.tasks) {
        if (task.deletedAt) continue;
        if (!includeCompletedTasks && task.status === 'completed') continue;
        if (
          tasksWithSessionRows.has(task.id) ||
          tasksWithSessionRows.has(`${task.source}:${task.id}`)
        ) {
          continue;
        }

        const date =
          toYmdDate(task.plannedDate) ||
          toYmdDate(task.due) ||
          (task.completedAt ? toYmdDate(task.completedAt) : '') ||
          (task.updatedAt ? toYmdDate(task.updatedAt) : today);

        if (!inDateRange(date, startDate, endDate)) continue;

        const startTime = normalizeHHMM(task.startTime);
        const endTime = normalizeHHMM(task.endTime);
        const computedFromClock = calculateDurationMin(startTime, endTime);

        let durationMin: number | '' = '';
        if (typeof task.durationMin === 'number' && task.durationMin > 0) {
          durationMin = round1(task.durationMin);
        } else if (typeof computedFromClock === 'number' && computedFromClock > 0) {
          durationMin = computedFromClock;
        }

        const plannedMin: number | '' =
          typeof task.plannedDurationMin === 'number' && task.plannedDurationMin > 0
            ? Math.round(task.plannedDurationMin)
            : '';

        const scheduleHints: string[] = [];
        if (task.plannedTime) {
          const planLabel = plannedMin
            ? `Plan: ${normalizeHHMM(task.plannedTime)} (${plannedMin}m)`
            : `Plan: ${normalizeHHMM(task.plannedTime)}`;
          scheduleHints.push(planLabel);
        }
        const dueDate = toYmdDate(task.due);
        if (dueDate && dueDate !== date) {
          scheduleHints.push(`Due: ${dueDate}`);
        }
        const combinedNotes = [
          task.notes?.trim(),
          scheduleHints.length > 0 ? `[${scheduleHints.join(' | ')}]` : '',
        ]
          .filter(Boolean)
          .join(' ');

        const completedDate =
          task.status === 'completed' ? toYmdDate(task.completedAt || task.updatedAt) : '';
        const { year, month } = extractYearMonth(date);

        const recordId =
          task.recordId || `TSK-${String(fallbackTaskSeq).padStart(4, '0')}`;
        fallbackTaskSeq += 1;

        rows.push({
          recordId,
          recordType: 'Task',
          date,
          titleName: task.title,
          category: task.category?.trim() || 'Uncategorized',
          status: resolveTaskSpreadsheetStatus(task),
          priority: mapPriorityLabel(task.priority),
          startDate: startTime ? date : '',
          startTime,
          endDate: endTime ? (completedDate || date) : '',
          endTime,
          durationMin,
          plannedDurationMin: plannedMin,
          durationVarianceMin: computeVariance(durationMin, plannedMin),
          habitCount: '',
          habitTarget: '',
          oldPlannedDate: '',
          newPlannedDate: '',
          reasonTrigger: '',
          actionNotes: combinedNotes,
          dueDate,
          completedDate,
          routed: 'No',
          folder: folderName,
          tags: (task.tags || []).filter(Boolean).join(', '),
          year,
          month,
        });
      }
    }
  }

  if (includeHabits) {
    // Build habit lookup and track sessionIds already exported from habit.completions[].logs
    const habitById = new Map<string, { habit: Habit; baseRecordId: string }>();
    const exportedSessionIds = new Set<string>();
    const habitDatesWithSessionRows = new Set<string>();

    let fallbackHabitSeq = 1;
    for (const habit of habits) {
      const baseRecordId =
        habit.recordId || `HAB-${String(fallbackHabitSeq).padStart(4, '0')}`;
      fallbackHabitSeq += 1;
      habitById.set(habit.id, { habit, baseRecordId });

      const target = getHabitTargetCount(habit);
      const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
      const entries = Object.entries(habit.completions || {});

      for (const [dateKey, entry] of entries) {
        const date = toYmdDate(dateKey);
        if (!date) continue;

        const isRoutine = Boolean(habit.routineSlots && habit.routineSlots.length > 0);
        const logs = Array.isArray(entry.logs) ? entry.logs : [];

        // If individual logs exist, export EVERY log immediately as its own row so Excel sums them up
        if (logs.length > 0) {
          const totalCount = isMeasurable
            ? entry.value ?? 0
            : isRoutine
              ? entry.slotIds?.length ?? logs.length
              : logs.length;
          const dayStatus =
            entry.status ||
            (totalCount >= target ? 'Done' : totalCount > 0 ? 'In Progress' : 'Skipped');

          logs.forEach((log, idx) => {
            if (log.sessionId) exportedSessionIds.add(log.sessionId);

            const logStartDate = toYmdDate(log.startDate) || date;
            const logEndDate = toYmdDate(log.endDate) || date;
            const logStartTime = normalizeHHMM(log.startTime);
            const logEndTime = normalizeHHMM(log.endTime);
            const rowDate = logEndDate || date;

            if (
              !inDateRange(rowDate, startDate, endDate) &&
              !inDateRange(logStartDate, startDate, endDate)
            ) {
              return;
            }
            if (!includeTodayHabits && rowDate >= today && dayStatus !== 'Done') return;

            const logDurationMin: number | '' =
              typeof log.durationMin === 'number' && log.durationMin > 0
                ? round1(log.durationMin)
                : calculateDateTimeDurationMin(logStartDate, logStartTime, logEndDate, logEndTime);

            const logCount = computeHabitLogValue(habit, log);
            const logStatus =
              dayStatus === 'Skipped'
                ? 'Skipped'
                : dayStatus === 'Done'
                  ? 'Done'
                  : 'In Progress';
            const completedDate = logStatus === 'Done' ? logEndDate : '';
            const { year, month } = extractYearMonth(rowDate);

            habitDatesWithSessionRows.add(`${habit.id}::${date}`);

            rows.push({
              recordId: `${baseRecordId}-${date.replace(/-/g, '')}-L${String(idx + 1).padStart(2, '0')}`,
              recordType: 'Habit',
              date: rowDate,
              titleName: habit.title,
              category: habit.category?.trim() || 'Health',
              status: logStatus,
              priority: '',
              startDate: logStartDate,
              startTime: logStartTime,
              endDate: logEndDate,
              endTime: logEndTime,
              durationMin: logDurationMin,
              plannedDurationMin: '',
              durationVarianceMin: '',
              habitCount: logCount,
              habitTarget: target,
              oldPlannedDate: '',
              newPlannedDate: '',
              reasonTrigger: '',
              actionNotes: log.notes?.trim() || '',
              dueDate: '',
              completedDate,
              routed: 'No',
              folder: 'Habits',
              tags: (habit.tags || []).filter(Boolean).join(', '),
              year,
              month,
            });
          });
          continue;
        }

        // Legacy entry without logs[] — check below after exporting unlinked habit timer sessions
        if (!inDateRange(date, startDate, endDate)) continue;

        const count =
          isMeasurable
            ? entry.value ?? 0
            : isRoutine
              ? entry.slotIds?.length ?? 0
              : 1;

        if (count <= 0 && entry.status !== 'Skipped' && !entry.startTime && !entry.durationMin) {
          continue;
        }

        const status =
          entry.status ||
          (count >= target ? 'Done' : count > 0 ? 'In Progress' : 'Skipped');

        if (!includeTodayHabits && date >= today && status !== 'Done') continue;

        // Check if legacy timer sessions exist for this habit & date; if so, we'll emit those individual rows instead
        const hasLegacyTimerSession = sessions.some((s) => {
          if (s.source !== 'habit' && !s.taskId?.startsWith('habit:')) return false;
          const sid = s.taskId.replace(/^habit:/, '');
          return sid === habit.id && (toYmdDate(s.endTime) || toYmdDate(s.startTime)) === date;
        });
        if (hasLegacyTimerSession) continue;

        const startTime = normalizeHHMM(entry.startTime);
        const endTime = normalizeHHMM(entry.endTime);
        const habitStartDate = toYmdDate(entry.startDate) || date;
        const habitEndDate = toYmdDate(entry.endDate) || date;
        const durationMin: number | '' =
          typeof entry.durationMin === 'number' && entry.durationMin > 0
            ? round1(entry.durationMin)
            : calculateDateTimeDurationMin(habitStartDate, startTime, habitEndDate, endTime);

        const completedDate = status === 'Done' ? habitEndDate : '';
        const { year, month } = extractYearMonth(date);

        rows.push({
          recordId: `${baseRecordId}-${date.replace(/-/g, '')}`,
          recordType: 'Habit',
          date,
          titleName: habit.title,
          category: habit.category?.trim() || 'Health',
          status,
          priority: '',
          startDate: habitStartDate,
          startTime,
          endDate: habitEndDate,
          endTime,
          durationMin,
          plannedDurationMin: '',
          durationVarianceMin: '',
          habitCount: count,
          habitTarget: target,
          oldPlannedDate: '',
          newPlannedDate: '',
          reasonTrigger: '',
          actionNotes: entry.notes?.trim() || '',
          dueDate: '',
          completedDate,
          routed: 'No',
          folder: 'Habits',
          tags: (habit.tags || []).filter(Boolean).join(', '),
          year,
          month,
        });
      }
    }

    // Export any habit timer SessionRecords not already covered by habit.completions[].logs
    let legacyHabitSesSeq = 1;
    for (const s of sessions) {
      if (s.source !== 'habit' && !s.taskId?.startsWith('habit:')) continue;
      if (exportedSessionIds.has(s.id)) continue;

      const habitId = s.taskId.replace(/^habit:/, '');
      const matchedHabit = habitById.get(habitId);
      const habit = matchedHabit?.habit;
      const logStartDate = toYmdDate(s.startTime) || toYmdDate(s.endTime) || today;
      const logEndDate = toYmdDate(s.endTime) || logStartDate;
      const date = logEndDate;

      if (habitDatesWithSessionRows.has(`${habitId}::${date}`)) continue;
      if (
        !inDateRange(date, startDate, endDate) &&
        !inDateRange(logStartDate, startDate, endDate)
      ) {
        continue;
      }

      const startTime = normalizeHHMM(s.startTime);
      const endTime = normalizeHHMM(s.endTime);
      const durationMin: number | '' =
        s.durationSeconds > 0
          ? round1(s.durationSeconds / 60)
          : calculateDateTimeDurationMin(logStartDate, startTime, logEndDate, endTime);

      const target = habit ? getHabitTargetCount(habit) : 1;
      const durationUnit = habit ? getHabitDurationUnit(habit.unit) : null;
      const isMeasurable = Boolean(habit && habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0);
      const habitCount: number = isMeasurable
        ? durationUnit === 'hours' && typeof durationMin === 'number'
          ? Math.round((durationMin / 60) * 100) / 100
          : durationUnit === 'minutes' && typeof durationMin === 'number'
            ? durationMin
            : 0
        : 1;

      const entry = habit?.completions?.[date];
      const dayStatus = entry?.status || (habitCount >= target ? 'Done' : 'In Progress');
      if (!includeTodayHabits && date >= today && dayStatus !== 'Done') continue;

      const { year, month } = extractYearMonth(date);
      const baseRecordId = matchedHabit?.baseRecordId || 'HAB';
      const modeTag = `Timer: ${s.timerMode === 'pomodoro' ? 'Pomodoro' : s.timerMode === 'countdown' ? 'Countdown' : 'Stopwatch'}`;

      rows.push({
        recordId: `${baseRecordId}-${date.replace(/-/g, '')}-S${String(legacyHabitSesSeq).padStart(2, '0')}`,
        recordType: 'Habit',
        date,
        titleName: habit?.title || s.taskTitle,
        category: s.excelCategory?.trim() || habit?.category?.trim() || 'Health',
        status: dayStatus,
        priority: '',
        startDate: logStartDate,
        startTime,
        endDate: logEndDate,
        endTime,
        durationMin,
        plannedDurationMin: '',
        durationVarianceMin: '',
        habitCount,
        habitTarget: target,
        oldPlannedDate: '',
        newPlannedDate: '',
        reasonTrigger: '',
        actionNotes: `[${modeTag}]`,
        dueDate: '',
        completedDate: dayStatus === 'Done' ? logEndDate : '',
        routed: 'No',
        folder: 'Habits',
        tags: (s.tags || habit?.tags || []).filter(Boolean).join(', '),
        year,
        month,
      });
      legacyHabitSesSeq += 1;
    }
  }

  if (includeProcrastinations) {
    let fallbackPrcSeq = 1;
    for (const p of procrastinations) {
      const date = toYmdDate(p.dateLogged) || today;
      if (!inDateRange(date, startDate, endDate)) continue;

      const recordId = p.recordId || `PRC-${String(fallbackPrcSeq).padStart(4, '0')}`;
      fallbackPrcSeq += 1;

      const delaySuffix =
        p.daysDelayed !== 0
          ? `Delayed ${p.daysDelayed > 0 ? '+' : ''}${p.daysDelayed}d`
          : 'Same day';
      const combinedNotes = [p.actionNotes?.trim(), delaySuffix]
        .filter(Boolean)
        .join(' | ');

      const rowStartDate = toYmdDate(p.promptStartedAt) || date;
      const startTime = normalizeHHMM(p.startTime || p.promptStartedAt);
      const rowEndDate = toYmdDate(p.loggedAt) || date;
      const endTime = normalizeHHMM(p.endTime || p.loggedAt);
      const durationMin: number | '' =
        typeof p.durationMin === 'number' && p.durationMin > 0
          ? round1(p.durationMin)
          : calculateDateTimeDurationMin(rowStartDate, startTime, rowEndDate, endTime);

      const { year, month } = extractYearMonth(date);

      rows.push({
        recordId,
        recordType: 'Procrastination',
        date,
        titleName: p.taskName,
        category: p.category?.trim() || 'Uncategorized',
        status: 'Rescheduled',
        priority: '',
        startDate: rowStartDate,
        startTime,
        endDate: rowEndDate,
        endTime,
        durationMin,
        plannedDurationMin: '',
        durationVarianceMin: '',
        habitCount: '',
        habitTarget: '',
        oldPlannedDate: toYmdDate(p.oldPlannedDate),
        newPlannedDate: toYmdDate(p.newPlannedDate),
        reasonTrigger: p.reason?.trim() || '',
        actionNotes: combinedNotes,
        dueDate: '',
        completedDate: '',
        routed: 'No',
        folder: p.folderName?.trim() || '',
        tags: (p.tags || []).filter(Boolean).join(', '),
        year,
        month,
      });
    }
  }

  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.recordType !== b.recordType) return a.recordType.localeCompare(b.recordType);
    if (a.startTime !== b.startTime) return a.startTime.localeCompare(b.startTime);
    return a.titleName.localeCompare(b.titleName);
  });

  return rows;
}

export function formatRowArray(
  row: CandenceLoggerRow,
  columnMode: ExportColumnMode = 'full',
): (string | number)[] {
  if (columnMode === 'full') {
    return [
      row.recordId,
      row.recordType,
      row.date,
      row.titleName,
      row.category,
      row.status,
      row.folder,
      row.tags,
      row.priority,
      row.startDate,
      row.startTime,
      row.endDate,
      row.endTime,
      row.plannedDurationMin,
      row.durationMin,
      row.habitCount,
      row.habitTarget,
      row.oldPlannedDate,
      row.newPlannedDate,
      row.reasonTrigger,
      row.actionNotes,
      row.dueDate,
      row.completedDate,
      'No',
      row.year,
      row.month,
    ];
  }

  const metaParts: string[] = [];
  if (row.folder) metaParts.push(`Folder: ${row.folder}`);
  if (row.tags) metaParts.push(`Tags: ${row.tags}`);
  const actionNotes =
    columnMode === 'strict17_with_meta_notes' && metaParts.length > 0
      ? [row.actionNotes, `[${metaParts.join(' | ')}]`].filter(Boolean).join(' ')
      : row.actionNotes;

  const base: (string | number)[] = [
    row.recordId,
    row.recordType,
    row.date,
    row.titleName,
    row.category,
    row.status,
    row.priority,
    row.startDate,
    row.startTime,
    row.endDate,
    row.endTime,
    row.durationMin,
    row.habitCount,
    row.habitTarget,
    row.oldPlannedDate,
    row.newPlannedDate,
    row.reasonTrigger,
    actionNotes,
    'No',
  ];

  if (columnMode === 'extended19') {
    base.push(row.folder, row.tags);
  }
  return base;
}

export function exportCandenceLoggerXlsx(
  rows: CandenceLoggerRow[],
  columnMode: ExportColumnMode = 'full',
): string {
  const headers =
    columnMode === 'full'
      ? [...CANDENCE_LOGGER_HEADERS_FULL]
      : columnMode === 'extended19'
        ? [...CANDENCE_LOGGER_HEADERS_EXTENDED]
        : [...CANDENCE_LOGGER_HEADERS_17];

  const aoa: (string | number)[][] = [
    headers,
    ...rows.map((r) => formatRowArray(r, columnMode)),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((header) => {
    switch (header) {
      case 'Record ID':
        return { wch: 24 };
      case 'Record Type':
        return { wch: 16 };
      case 'Date':
      case 'Start Date':
      case 'End Date':
      case 'Old Planned Date':
      case 'New Planned Date':
      case 'Due Date':
      case 'Completed Date':
        return { wch: 14 };
      case 'Title / Name':
        return { wch: 30 };
      case 'Category':
        return { wch: 16 };
      case 'Status':
        return { wch: 14 };
      case 'Priority':
        return { wch: 10 };
      case 'Start Time':
      case 'End Time':
        return { wch: 11 };
      case 'Duration (Min)':
      case 'Actual Duration (Min)':
      case 'Planned Duration (Min)':
      case 'Habit Count':
      case 'Habit Target':
        return { wch: 16 };
      case 'Reason / Trigger':
        return { wch: 24 };
      case 'Action / Notes':
        return { wch: 36 };
      case 'Routed?':
        return { wch: 9 };
      case 'Year':
      case 'Month':
        return { wch: 8 };
      case 'Folder':
        return { wch: 18 };
      case 'Tags':
        return { wch: 22 };
      default:
        return { wch: 14 };
    }
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, CANDENCE_LOGGER_SHEET_NAME);

  const datePart = getLocalTodayYmd();
  const filename = `Candence_Logger_${datePart}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function buildRow5Tsv(
  rows: CandenceLoggerRow[],
  columnMode: ExportColumnMode = 'strict17_with_meta_notes',
): string {
  return rows
    .map((r) =>
      formatRowArray(r, columnMode)
        .map((cell) => String(cell ?? '').replace(/[\t\r\n]+/g, ' '))
        .join('\t'),
    )
    .join('\n');
}
