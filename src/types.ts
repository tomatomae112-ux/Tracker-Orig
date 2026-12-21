export type ThemeMode = 'dark' | 'light';

export type AppTab =
  | 'dashboard'
  | 'calendar'
  | 'tasks'
  | 'matrix'
  | 'timer'
  | 'habits'
  | 'habit_matrix'
  | 'countdowns'
  | 'split'
  | 'analytics'
  | 'settings'
  | 'guide';

export type TaskWorkspaceView = 'list' | 'matrix' | 'kanban' | 'timeline';

export type EisenhowerQuadrant = 'q1' | 'q2' | 'q3' | 'q4';

export type KanbanStage = 'todo' | 'in_progress' | 'review' | 'done';

export type SpreadsheetTaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Done'
  | 'Rescheduled'
  | 'Cancelled';

export const SPREADSHEET_TASK_STATUSES: SpreadsheetTaskStatus[] = [
  'Not Started',
  'In Progress',
  'Done',
  'Rescheduled',
  'Cancelled',
];

export const DEFAULT_CATEGORIES: string[] = [
  'Work',
  'Study',
  'Health',
  'Personal',
  'Finance',
  'Errands',
  'Creative',
  'Admin',
];

export const COMMON_PROCRASTINATION_TRIGGERS: string[] = [
  'Low energy',
  'Unclear next step',
  'Task felt too big',
  'Distractions',
  'Time conflict',
  'Waiting on someone',
  'Stress / overwhelm',
  'Poor sleep',
];

export type SidebarFilter =
  | { type: 'inbox' }
  | { type: 'today' }
  | { type: 'tomorrow' }
  | { type: 'next7' }
  | { type: 'all' }
  | { type: 'completed' }
  | { type: 'trash' }
  | { type: 'tag'; tag?: string }
  | { type: 'folderGroup'; groupId: string }
  | { type: 'folder'; folderId: string };

export type PriorityLevel = 'high' | 'medium' | 'low' | 'none';

export type FocusItemSource =
  | 'local-task'
  | 'google-task'
  | 'google-subtask'
  | 'calendar-event'
  | 'custom-task'
  | 'countdown'
  | 'habit';

export interface FocusItem {
  id: string;
  title: string;
  projectLabel: string;
  source: FocusItemSource;
  priority?: PriorityLevel;
  category?: string;
  tags?: string[];
  plannedDurationMin?: number;
  habitId?: string;
  googleTaskListId?: string;
  googleTaskId?: string;
  calendarEventId?: string;
}

export interface ProjectTask {
  id: string;
  recordId?: string; // Persistent Excel ID e.g. TSK-0001
  listId: string;
  title: string;
  notes?: string;
  category?: string; // Excel Category — independent of Folder/Project!
  plannedDate?: string; // YYYY-MM-DD when user plans to do the task (separate from due date)
  plannedTime?: string; // HH:MM (24-hour) planned start time like Google Calendar
  plannedDurationMin?: number; // Planned duration in minutes
  due?: string; // YYYY-MM-DD deadline (separate from plannedDate)
  status: 'needsAction' | 'completed';
  workflowStatus?: SpreadsheetTaskStatus; // App-managed: Not Started | In Progress | Done | Rescheduled | Cancelled
  startTime?: string; // App-recorded HH:MM (24-hour) when focus timer started
  endTime?: string; // App-recorded HH:MM (24-hour) when task was checked Done
  durationMin?: number; // App-tracked minutes accumulated from focus sessions
  completedAt?: string;
  parentId?: string;
  position?: string;
  priority: PriorityLevel;
  quadrant?: EisenhowerQuadrant;
  kanbanStage?: KanbanStage;
  tags?: string[];
  deletedAt?: string;
  source: 'google' | 'local';
  updatedAt?: string;
}

// Represents a Project/Folder (independent from Excel Category)
export interface ProjectFolder {
  id: string;
  title: string;
  source: 'google' | 'local';
  accent?: CountdownAccent;
  tasks: ProjectTask[];
  updatedAt?: string;
}

// Top-level Folder Group container that holds multiple Projects
export interface FolderGroup {
  id: string;
  name: string;
  accent: CountdownAccent;
  projectIds: string[];
}

export interface UpcomingCalendarEvent {
  id: string;
  calendarId: string;
  calendarName: string;
  calendarColor?: string;
  canEdit?: boolean;
  summary: string;
  description?: string;
  start: string;
  end: string;
  isAllDay: boolean;
  htmlLink?: string;
}

export type CalendarViewMode = 'day' | 'week' | 'month' | 'year';

export type TimerMode = 'pomodoro' | 'stopwatch' | 'countdown';

export type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak';

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartNext: boolean;
}

export type CountdownAccent = 'rose' | 'amber' | 'emerald' | 'blue' | 'indigo' | 'violet';

export type HabitColor =
  | CountdownAccent
  | 'teal'
  | 'cyan'
  | 'sky'
  | 'purple'
  | 'fuchsia'
  | 'pink'
  | 'red'
  | 'orange'
  | 'lime'
  | 'slate';

export interface EventCountdown {
  id: string;
  title: string;
  targetIso: string; // ISO 8601 target date/time
  accent: CountdownAccent;
  calendarId?: string;
  calendarEventId?: string;
  calendarName?: string;
  taskId?: string;
  listId?: string;
  folderName?: string;
  plannedDurationMin?: number;
  category?: string;
  tags?: string[];
  priority?: PriorityLevel;
}

export type HabitFrequency =
  | 'daily'
  | 'weekdays'
  | 'weekly'
  | 'specific_days'
  | 'times_per_week'
  | 'specific_dates';

export type HabitTimeOfDay = 'anytime' | 'morning' | 'afternoon' | 'evening' | 'night';

export interface HabitRoutineSlot {
  id: string;
  label: string;
  timeOfDay: HabitTimeOfDay;
  scheduledTime?: string; // HH:MM (24-hour wall-clock)
}

export type HabitType = 'boolean' | 'measurable';

export interface HabitSlotCompletionEntry {
  completedAt: string; // Exact ISO timestamp when slot was completed
  calendarEventId?: string;
  calendarId?: string;
  syncTimeMode?: 'scheduled' | 'actual';
}

export interface HabitLogEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endDate: string; // YYYY-MM-DD
  endTime: string; // HH:MM (24h)
  durationMin?: number; // Computed or tracked minutes for this single log
  value?: number; // Amount logged by this single entry (summed for daily target)
  notes?: string;
  loggedAt: string; // ISO timestamp when logged
  sessionId?: string; // Links back to focus timer SessionRecord.id
}

export interface HabitCompletionEntry {
  completedAt: string; // Exact ISO timestamp when completed
  value?: number; // Logged amount for measurable habits (or completed count) — summed across logs
  slotIds?: string[]; // Checked routine slot IDs for multi-occurrence habits
  slotCompletions?: Record<string, HabitSlotCompletionEntry>;
  startDate?: string; // Optional YYYY-MM-DD when habit starts on a previous day (e.g. Sleep: yesterday → today)
  endDate?: string; // Optional YYYY-MM-DD when habit ends (defaults to entry date)
  startTime?: string; // Per-day HH:MM (24h) independent for this date
  endTime?: string; // Per-day HH:MM (24h) independent for this date
  durationMin?: number; // Per-day tracked timer minutes — summed across logs
  status?: 'Done' | 'In Progress' | 'Skipped';
  notes?: string;
  logs?: HabitLogEntry[]; // Individual logged sessions/entries for this date (each exported as its own Excel row)
  calendarEventId?: string;
  calendarId?: string;
  syncTimeMode?: 'scheduled' | 'actual';
}

export interface Habit {
  id: string;
  recordId?: string; // Persistent Excel ID e.g. HAB-0001
  title: string;
  category?: string; // Excel Category — independent of Folder/Project!
  tags?: string[];
  accent: HabitColor;
  icon?: string;
  frequency: HabitFrequency;
  daysOfWeek?: number[]; // 0 (Sun) - 6 (Sat) for specific_days
  timesPerWeek?: number; // 1 - 7 for times_per_week
  specificDates?: string[]; // YYYY-MM-DD dates for specific_dates
  timeOfDay?: HabitTimeOfDay; // single-occurrence lane
  scheduledTime?: string; // HH:MM start time for single occurrence
  endTime?: string; // HH:MM optional end time for Excel logging
  routineSlots?: HabitRoutineSlot[]; // multiple occurrences/routines per day
  habitType?: HabitType; // defaults to 'boolean'
  targetValue?: number; // e.g., 8 for glasses of water, 120 for Study
  unit?: string; // e.g., 'glasses', 'hours', 'mins', 'pages'
  createdAt: string;
  completions: Record<string, HabitCompletionEntry>; // keyed by YYYY-MM-DD
}

export interface ProcrastinationEntry {
  id: string;
  recordId: string; // e.g. PRC-0001
  dateLogged: string; // YYYY-MM-DD
  taskId?: string;
  taskName: string;
  category: string;
  folderName?: string;
  tags?: string[];
  oldPlannedDate: string; // YYYY-MM-DD
  newPlannedDate: string; // YYYY-MM-DD
  daysDelayed: number; // New Planned Date minus Old Planned Date
  startTime?: string; // HH:MM (24h) when prompt appeared
  endTime?: string; // HH:MM (24h) when Log button clicked
  durationMin?: number; // Elapsed minutes between prompt appearing and logging
  promptStartedAt?: string; // ISO timestamp when prompt appeared
  loggedAt?: string; // ISO timestamp when Log button clicked
  reason: string;
  actionNotes: string;
  createdAt: string;
}

export interface PendingProcrastinationPrompt {
  taskId?: string;
  taskName: string;
  category: string;
  folderName?: string;
  tags?: string[];
  oldPlannedDate: string;
  newPlannedDate: string;
  promptStartedAt?: string;
  promptStartTime?: string;
}

export interface PendingDateChangeChoice {
  task: ProjectTask;
  oldPlannedDate: string;
  newPlannedDate: string;
  pendingUpdates?: {
    title: string;
    priority: PriorityLevel;
    due?: string;
    plannedDate?: string;
    plannedTime?: string;
    plannedDurationMin?: number;
    startTime?: string;
    endTime?: string;
    notes?: string;
    tags?: string[];
    category?: string;
    targetListId?: string;
  };
}

export interface RecordIdCounters {
  task: number;
  habit: number;
  procrastination: number;
}

export type SyncStatus = 'synced' | 'pending' | 'failed';

export interface SessionRecord {
  id: string;
  taskId: string;
  taskTitle: string;
  category: string;
  source?: FocusItemSource;
  timerMode?: TimerMode;
  startTime: string; // ISO 8601 timestamp
  endTime: string; // ISO 8601 timestamp
  durationSeconds: number;
  plannedDurationMin?: number; // Snapshot of task/habit planned duration at time of logging
  excelCategory?: string; // Independent Excel category snapshot
  tags?: string[]; // Tags snapshot
  syncStatus: SyncStatus;
  calendarId?: string;
  calendarName?: string;
  calendarEventId?: string;
  calendarEventLink?: string;
  syncError?: string;
}

export interface StatusBanner {
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  detail: string;
  linkUrl?: string;
  linkLabel?: string;
  actionLabel?: string;
  actionSessionId?: string;
  requiresReconnect?: boolean;
}

