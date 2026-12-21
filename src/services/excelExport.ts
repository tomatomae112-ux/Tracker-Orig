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
  'Start Time',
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
  'Start Time',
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
  startTime: string; // HH:MM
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
  includeTodayHabits?: boolean; // default false: log habits only once the day ends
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
        // Habits are exported strictly as per-day rows after the day ends
        continue;
      }

      const date = toYmdDate(s.startTime || s.endTime) || today;
      if (!inDateRange(date, startDate, endDate)) continue;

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
      const actualMin = s.durationSeconds > 0 ? round1(s.durationSeconds / 60) : '';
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
        startTime,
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
          startTime,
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
    let fallbackHabitSeq = 1;
    for (const habit of habits) {
      const baseRecordId =
        habit.recordId || `HAB-${String(fallbackHabitSeq).padStart(4, '0')}`;
      fallbackHabitSeq += 1;
      const target = getHabitTargetCount(habit);
      const entries = Object.entries(habit.completions || {});
      for (const [dateKey, entry] of entries) {
        const date = toYmdDate(dateKey);
        if (!inDateRange(date, startDate, endDate)) continue;

        const isRoutine = Boolean(habit.routineSlots && habit.routineSlots.length > 0);
        const count =
          habit.habitType === 'measurable'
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

        // Log finished habits immediately as soon as Done; hide unfinished today habits only if toggle is off
        if (!includeTodayHabits && date >= today && status !== 'Done') continue;

        // Strictly per-day (or overnight cross-day) start/end/duration — never leak times from habit defaults or other days
        const startTime = normalizeHHMM(entry.startTime);
        const endTime = normalizeHHMM(entry.endTime);
        const habitStartDate = toYmdDate(entry.startDate) || date;
        const habitEndDate = toYmdDate(entry.endDate) || date;
        const durationMin: number | '' =
          typeof entry.durationMin === 'number' && entry.durationMin > 0
            ? round1(entry.durationMin)
            : calculateDateTimeDurationMin(habitStartDate, startTime, habitEndDate, endTime);

        const isCrossDay = habitStartDate !== date || habitEndDate !== date;
        const spanNote = isCrossDay
          ? `Span: ${habitStartDate}${startTime ? ` ${startTime}` : ''} → ${habitEndDate}${endTime ? ` ${endTime}` : ''}`
          : '';
        const baseNotes = entry.notes?.trim() || '';
        const actionNotes = spanNote
          ? baseNotes
            ? `${baseNotes} | ${spanNote}`
            : spanNote
          : baseNotes;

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
          startTime,
          endTime,
          durationMin,
          plannedDurationMin: '',
          durationVarianceMin: '',
          habitCount: count,
          habitTarget: target,
          oldPlannedDate: '',
          newPlannedDate: '',
          reasonTrigger: '',
          actionNotes,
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

      const startTime = normalizeHHMM(p.startTime || p.promptStartedAt);
      const endTime = normalizeHHMM(p.endTime || p.loggedAt);
      const durationMin: number | '' =
        typeof p.durationMin === 'number' && p.durationMin > 0
          ? round1(p.durationMin)
          : calculateDurationMin(startTime, endTime);

      const { year, month } = extractYearMonth(date);

      rows.push({
        recordId,
        recordType: 'Procrastination',
        date,
        titleName: p.taskName,
        category: p.category?.trim() || 'Uncategorized',
        status: 'Rescheduled',
        priority: '',
        startTime,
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
      row.startTime,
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
    row.startTime,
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
        return { wch: 20 };
      case 'Record Type':
        return { wch: 16 };
      case 'Date':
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
