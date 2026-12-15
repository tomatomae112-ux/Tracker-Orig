export type ThemeMode = 'dark' | 'light';

export type AppTab =
  | 'dashboard'
  | 'tasks'
  | 'timer'
  | 'habits'
  | 'countdowns'
  | 'calendar'
  | 'analytics'
  | 'settings';

export type TaskWorkspaceView = 'list' | 'matrix' | 'kanban' | 'timeline';

export type EisenhowerQuadrant = 'q1' | 'q2' | 'q3' | 'q4';

export type KanbanStage = 'todo' | 'in_progress' | 'review' | 'done';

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
  | 'google-task'
  | 'google-subtask'
  | 'calendar-event'
  | 'custom-task'
  | 'countdown';

export interface FocusItem {
  id: string;
  title: string;
  projectLabel: string;
  source: FocusItemSource;
  priority?: PriorityLevel;
  googleTaskListId?: string;
  googleTaskId?: string;
  calendarEventId?: string;
}

export interface ProjectTask {
  id: string;
  listId: string;
  title: string;
  notes?: string;
  due?: string; // YYYY-MM-DD local date string
  status: 'needsAction' | 'completed';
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

// Represents a Project (backed by a Google Tasks List or a local project)
export interface ProjectFolder {
  id: string;
  title: string;
  source: 'google' | 'local';
  accent?: CountdownAccent;
  tasks: ProjectTask[];
  updatedAt?: string;
}

// Top-level Folder container that holds multiple Projects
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
  scheduledTime?: string; // HH:MM (24-hour Asia/Manila wall-clock)
}

export type HabitType = 'boolean' | 'measurable';

export interface HabitSlotCompletionEntry {
  completedAt: string; // Exact Asia/Manila ISO timestamp when slot was completed
  calendarEventId?: string;
  calendarId?: string;
  syncTimeMode?: 'scheduled' | 'actual';
}

export interface HabitCompletionEntry {
  completedAt: string; // Exact Asia/Manila ISO timestamp when completed
  value?: number; // Logged amount for measurable habits (or completed count)
  slotIds?: string[]; // Checked routine slot IDs for multi-occurrence habits
  slotCompletions?: Record<string, HabitSlotCompletionEntry>;
  calendarEventId?: string;
  calendarId?: string;
  syncTimeMode?: 'scheduled' | 'actual';
}

export interface Habit {
  id: string;
  title: string;
  accent: HabitColor;
  icon?: string;
  frequency: HabitFrequency;
  daysOfWeek?: number[]; // 0 (Sun) - 6 (Sat) for specific_days
  timesPerWeek?: number; // 1 - 7 for times_per_week
  specificDates?: string[]; // YYYY-MM-DD dates for specific_dates
  timeOfDay?: HabitTimeOfDay; // single-occurrence lane
  scheduledTime?: string; // HH:MM optional time for single occurrence
  routineSlots?: HabitRoutineSlot[]; // multiple occurrences/routines per day
  habitType?: HabitType; // defaults to 'boolean'
  targetValue?: number; // e.g., 8 for Sleep, 120 for Study
  unit?: string; // e.g., 'hours', 'mins', 'pages'
  createdAt: string;
  completions: Record<string, HabitCompletionEntry>; // keyed by YYYY-MM-DD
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
  syncStatus: SyncStatus;
  calendarId?: string;
  calendarName?: string;
  calendarEventId?: string;
  calendarEventLink?: string;
  syncError?: string;
}

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  primary?: boolean;
  accessRole?: string;
  backgroundColor?: string;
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
