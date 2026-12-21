import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Columns2,
  Flame,
  Grid2X2,
  Grid3X3,
  Hourglass,
  LayoutDashboard,
  ListTodo,
  Maximize2,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { ActiveFocusBar } from './components/ActiveFocusBar';
import { AnalyticsView } from './components/AnalyticsView';
import { CalendarEventModal } from './components/CalendarEventModal';
import { DailyTimeline } from './components/DailyTimeline';
import { DateChangeReasonModal } from './components/DateChangeReasonModal';
import { EisenhowerMatrix } from './components/EisenhowerMatrix';
import { EventCountdowns } from './components/EventCountdowns';
import { FullCalendarView } from './components/FullCalendarView';
import { GuideView } from './components/GuideView';
import { HabitsView } from './components/HabitsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProcrastinationModal } from './components/ProcrastinationModal';
import { ProjectFolders } from './components/ProjectFolders';
import { HabitLogSavePayload } from './components/HabitLogModal';
import { HabitCreatePayload, QuickHabitsCard } from './components/QuickHabitsCard';
import { SessionHistory } from './components/SessionHistory';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StartFocusPromptModal } from './components/StartFocusPromptModal';
import { TimerPanel } from './components/TimerPanel';
import {
  CadenceWorkspaceSnapshot,
  LocalFolderStateInfo,
  connectDocumentsAppFolder,
  disconnectLocalFolder,
  downloadWorkspaceBackup,
  getSavedLocalFolderState,
  isDirectoryPickerSupported,
  loadOfflineWorkspaceSnapshot,
  parseWorkspaceBackupFile,
  restoreSnapshotFromLocalFolder,
  saveOfflineWorkspaceSnapshot,
  syncSnapshotToLocalFolder,
} from './services/localFolderStorage';
import {
  AppTab,
  CalendarViewMode,
  CountdownAccent,
  DEFAULT_CATEGORIES,
  EisenhowerQuadrant,
  EventCountdown,
  FocusItem,
  FolderGroup,
  Habit,
  HabitLogEntry,
  KanbanStage,
  PendingDateChangeChoice,
  PendingProcrastinationPrompt,
  PomodoroPhase,
  PomodoroSettings,
  PriorityLevel,
  ProcrastinationEntry,
  ProjectFolder,
  ProjectTask,
  RecordIdCounters,
  SessionRecord,
  SidebarFilter,
  SpreadsheetTaskStatus,
  StatusBanner,
  TaskWorkspaceView,
  ThemeMode,
  TimerMode,
  UpcomingCalendarEvent,
} from './types';
import {
  calculateDaysDelayed,
  calculateDurationMin,
  formatManilaOffsetIso,
  formatRecordId,
  generateId,
  getExistingHabitLogs,
  getHabitDurationUnit,
  getLocalTodayYmd,
  getNowHHMM,
  isTodayLocal,
  makeManilaDate,
  normalizeHHMM,
  playCompletionChime,
  summarizeHabitLogs,
  toYmdDate,
} from './utils/time';

const STORAGE_KEYS = {
  THEME: 'candence.theme.v2',
  LOCAL_FOLDERS: 'candence.localFolders.v2',
  FOLDER_GROUPS: 'candence.folderGroups.v2',
  PROJECT_ORDER: 'candence.projectOrder.v2',
  TRASHED_TASKS: 'candence.trashedTasks.v2',
  EXPANDED_FOLDERS: 'candence.expandedFolders.v2',
  ACTIVE_FOCUS_ITEM: 'candence.activeFocusItem.v2',
  SESSIONS: 'candence.sessions.v2',
  CALENDAR_EVENTS: 'candence.calendarEvents.v2',
  HIDDEN_CALENDARS: 'candence.hiddenCalendarIds.v2',
  COUNTDOWNS: 'candence.countdowns.v2',
  HABITS: 'candence.habits.v2',
  PROCRASTINATIONS: 'candence.procrastinations.v2',
  CATEGORIES: 'candence.categories.v2',
  COUNTERS: 'candence.recordIdCounters.v2',
  POMODORO_SETTINGS: 'candence.pomodoroSettings.v2',
  TIMER_MODE: 'candence.timerMode.v2',
  COUNTDOWN_DURATION: 'candence.countdownSeconds.v2',
  NAV_TAB_ORDER: 'candence.navTabOrder.v1',
  SPLIT_LAYOUT: 'candence.splitLayout.v1',
};

const LOCAL_CALENDARS = [
  { id: 'local-primary', summary: 'Personal Calendar', primary: true, backgroundColor: '#3b82f6' },
  { id: 'local-milestones', summary: 'Milestones & Deadlines', primary: false, backgroundColor: '#6366f1' },
];

const DEFAULT_POMODORO: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartNext: false,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function createInitialFolders(): ProjectFolder[] {
  const today = getLocalTodayYmd();
  return [
    {
      id: 'local-inbox',
      title: 'General Tasks',
      source: 'local',
      accent: 'blue',
      tasks: [
        {
          id: 'task-welcome-1',
          recordId: 'TSK-0001',
          listId: 'local-inbox',
          title: 'Plan today’s top 3 priorities',
          notes: 'Use Folders to group projects and Excel Categories independently for reporting.',
          category: 'Personal',
          plannedDate: today,
          plannedDurationMin: 30,
          status: 'needsAction',
          workflowStatus: 'Not Started',
          priority: 'high',
          quadrant: 'q1',
          kanbanStage: 'todo',
          tags: ['planning', 'daily'],
          source: 'local',
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'task-welcome-2',
          recordId: 'TSK-0002',
          listId: 'local-inbox',
          title: 'Test exporting Candence_Logger in Settings',
          notes: 'Open Settings → Excel Export to download .xlsx or copy Row 5 TSV.',
          category: 'Admin',
          plannedDate: today,
          plannedDurationMin: 15,
          status: 'needsAction',
          workflowStatus: 'Not Started',
          priority: 'medium',
          quadrant: 'q2',
          kanbanStage: 'todo',
          tags: ['setup'],
          source: 'local',
          updatedAt: new Date().toISOString(),
        },
      ],
    },
  ];
}

function createInitialHabits(): Habit[] {
  return [
    {
      id: 'habit-water',
      recordId: 'HAB-0001',
      title: 'Drink Water',
      category: 'Health',
      tags: ['hydration'],
      accent: 'cyan',
      icon: 'droplets',
      frequency: 'daily',
      timeOfDay: 'anytime',
      habitType: 'measurable',
      targetValue: 8,
      unit: 'glasses',
      createdAt: new Date().toISOString(),
      completions: {},
    },
  ];
}

const TOP_NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'matrix', label: 'Matrix', icon: Grid2X2 },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'habit_matrix', label: 'Habit Matrix', icon: Grid3X3 },
  { id: 'countdowns', label: 'Countdown', icon: Hourglass },
  { id: 'split', label: 'Split View', icon: Columns2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'guide', label: 'Guide', icon: BookOpen },
];

const SPLIT_PANE_OPTIONS = TOP_NAV_ITEMS.filter((item) => item.id !== 'split');

type SplitRatio = '50-50' | '60-40' | '40-60';

interface SplitLayoutState {
  left: AppTab;
  right: AppTab;
  ratio: SplitRatio;
}

export default function App() {
  // Appearance & Navigation
  const [theme, setTheme] = useState<ThemeMode>(() =>
    readJson<ThemeMode>(STORAGE_KEYS.THEME, 'dark'),
  );
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [navTabOrder, setNavTabOrder] = useState<AppTab[]>(() => {
    const defaultIds = TOP_NAV_ITEMS.map((item) => item.id);
    const saved = readJson<AppTab[] | null>(STORAGE_KEYS.NAV_TAB_ORDER, null);
    if (!Array.isArray(saved) || saved.length === 0) return defaultIds;
    const validSet = new Set(defaultIds);
    const deduped = saved.filter((id, idx) => validSet.has(id) && saved.indexOf(id) === idx);
    for (const id of defaultIds) {
      if (!deduped.includes(id)) deduped.push(id);
    }
    return deduped;
  });
  const [draggingNavTab, setDraggingNavTab] = useState<AppTab | null>(null);
  const [dragOverNavTab, setDragOverNavTab] = useState<AppTab | null>(null);
  const [splitLayout, setSplitLayout] = useState<SplitLayoutState>(() => {
    const saved = readJson<Partial<SplitLayoutState> | null>(STORAGE_KEYS.SPLIT_LAYOUT, null);
    const validPaneIds = new Set(SPLIT_PANE_OPTIONS.map((o) => o.id));
    const left = saved?.left && validPaneIds.has(saved.left) ? saved.left : 'tasks';
    const right = saved?.right && validPaneIds.has(saved.right) ? saved.right : 'timer';
    const ratio: SplitRatio =
      saved?.ratio === '60-40' || saved?.ratio === '40-60' ? saved.ratio : '50-50';
    return { left, right, ratio };
  });
  const [calendarViewMode, setCalendarViewMode] = useState<CalendarViewMode>('month');
  const [calendarAnchorDate, setCalendarAnchorDate] = useState<Date>(() => new Date());
  const [taskViewMode, setTaskViewMode] = useState<TaskWorkspaceView>('list');
  const [habitSubView, setHabitSubView] = useState<'all' | 'board' | 'matrix'>('all');
  const [sidebarFilter, setSidebarFilter] = useState<SidebarFilter>({ type: 'all' });
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Local-first Workspace State (zero login, zero cloud)
  const [localFolders, setLocalFolders] = useState<ProjectFolder[]>(() => {
    const saved = readJson<ProjectFolder[] | null>(STORAGE_KEYS.LOCAL_FOLDERS, null);
    if (saved && saved.length > 0) return saved;
    // Graceful migrate from old key if user had existing local data
    const legacy = readJson<ProjectFolder[] | null>('cadence.localFolders.v2', null);
    return legacy && legacy.length > 0 ? legacy : createInitialFolders();
  });
  const [folderGroups, setFolderGroups] = useState<FolderGroup[]>(() =>
    readJson<FolderGroup[]>(STORAGE_KEYS.FOLDER_GROUPS, readJson('cadence.folderGroups.v1', [])),
  );
  const [projectOrder, setProjectOrder] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.PROJECT_ORDER, []),
  );
  const [trashedTasks, setTrashedTasks] = useState<ProjectTask[]>(() =>
    readJson<ProjectTask[]>(STORAGE_KEYS.TRASHED_TASKS, readJson('cadence.trashedTasks.v1', [])),
  );
  const [expandedFolderIds, setExpandedFolderIds] = useState<Record<string, boolean>>(() =>
    readJson<Record<string, boolean>>(STORAGE_KEYS.EXPANDED_FOLDERS, { 'local-inbox': true }),
  );
  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = readJson<Habit[] | null>(STORAGE_KEYS.HABITS, null);
    if (saved) return saved;
    const legacy = readJson<Habit[] | null>('cadence.habits.v1', null);
    return legacy && legacy.length > 0 ? legacy : createInitialHabits();
  });
  const [countdowns, setCountdowns] = useState<EventCountdown[]>(() =>
    readJson<EventCountdown[]>(STORAGE_KEYS.COUNTDOWNS, readJson('cadence.countdowns.v1', [])),
  );
  const [sessions, setSessions] = useState<SessionRecord[]>(() =>
    readJson<SessionRecord[]>(STORAGE_KEYS.SESSIONS, readJson('cadence.sessions.v1', [])),
  );
  const [calendarEvents, setCalendarEvents] = useState<UpcomingCalendarEvent[]>(() =>
    readJson<UpcomingCalendarEvent[]>(STORAGE_KEYS.CALENDAR_EVENTS, []),
  );
  const [hiddenCalendarIds, setHiddenCalendarIds] = useState<Record<string, boolean>>(() =>
    readJson<Record<string, boolean>>(STORAGE_KEYS.HIDDEN_CALENDARS, {}),
  );
  const [procrastinations, setProcrastinations] = useState<ProcrastinationEntry[]>(() =>
    readJson<ProcrastinationEntry[]>(STORAGE_KEYS.PROCRASTINATIONS, []),
  );
  const [categories, setCategories] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES),
  );
  const [recordIdCounters, setRecordIdCounters] = useState<RecordIdCounters>(() =>
    readJson<RecordIdCounters>(STORAGE_KEYS.COUNTERS, {
      task: 3,
      habit: 2,
      procrastination: 1,
    }),
  );

  // Calendar Event Modal
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<UpcomingCalendarEvent | null>(null);
  const [eventModalSlotStart, setEventModalSlotStart] = useState<Date | null>(null);

  // Procrastination Modal (auto-prompt + manual edit) & Wrong-date vs Procrastinated choice modal
  const [pendingDateChange, setPendingDateChange] =
    useState<PendingDateChangeChoice | null>(null);
  const [pendingProcrastination, setPendingProcrastination] =
    useState<PendingProcrastinationPrompt | null>(null);
  const [editingProcrastination, setEditingProcrastination] =
    useState<ProcrastinationEntry | null>(null);
  const [isProcrastinationModalOpen, setIsProcrastinationModalOpen] = useState(false);

  // Focus Timer State
  const [activeFocusItem, setActiveFocusItem] = useState<FocusItem | null>(() =>
    readJson<FocusItem | null>(STORAGE_KEYS.ACTIVE_FOCUS_ITEM, null),
  );
  const [timerMode, setTimerMode] = useState<TimerMode>(() =>
    readJson<TimerMode>(STORAGE_KEYS.TIMER_MODE, 'pomodoro'),
  );
  const [pomodoroSettings, setPomodoroSettings] = useState<PomodoroSettings>(() =>
    readJson<PomodoroSettings>(STORAGE_KEYS.POMODORO_SETTINGS, DEFAULT_POMODORO),
  );
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('focus');
  const [pomodoroCycle, setPomodoroCycle] = useState(1);
  const [countdownTargetSeconds, setCountdownTargetSeconds] = useState<number>(() =>
    readJson<number>(STORAGE_KEYS.COUNTDOWN_DURATION, 25 * 60),
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [isFocusBarDismissed, setIsFocusBarDismissed] = useState(false);
  const [isFocusBarMinimized, setIsFocusBarMinimized] = useState(false);
  const [pendingFocusStart, setPendingFocusStart] = useState<FocusItem | null>(null);
  const sessionStartIsoRef = useRef<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<StatusBanner | null>(null);

  // Local Documents folder sync state
  const [localFolderState, setLocalFolderState] = useState<LocalFolderStateInfo>({
    isSupported: isDirectoryPickerSupported(),
    status: isDirectoryPickerSupported() ? 'disconnected' : 'unsupported',
    folderLabel: null,
    lastSyncedAt: null,
  });
  const [isLocalFolderBusy, setIsLocalFolderBusy] = useState(false);
  const [localFolderMessage, setLocalFolderMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Hydrate IndexedDB snapshot & local folder status on mount
  const didHydrateRef = useRef(false);
  useEffect(() => {
    void (async () => {
      const folderInfo = await getSavedLocalFolderState();
      setLocalFolderState(folderInfo);
      if (!localStorage.getItem(STORAGE_KEYS.LOCAL_FOLDERS)) {
        const idbSnap = await loadOfflineWorkspaceSnapshot();
        if (idbSnap && Array.isArray(idbSnap.localFolders) && idbSnap.localFolders.length > 0) {
          setLocalFolders(idbSnap.localFolders);
          if (idbSnap.folderGroups) setFolderGroups(idbSnap.folderGroups);
          if (idbSnap.projectOrder) setProjectOrder(idbSnap.projectOrder);
          if (idbSnap.trashedTasks) setTrashedTasks(idbSnap.trashedTasks);
          if (idbSnap.habits) setHabits(idbSnap.habits);
          if (idbSnap.countdowns) setCountdowns(idbSnap.countdowns);
          if (idbSnap.sessions) setSessions(idbSnap.sessions);
          if (idbSnap.calendarEvents) setCalendarEvents(idbSnap.calendarEvents);
          if (idbSnap.procrastinations) setProcrastinations(idbSnap.procrastinations);
          if (idbSnap.customCategories) setCategories(idbSnap.customCategories);
          if (idbSnap.recordIdCounters) setRecordIdCounters(idbSnap.recordIdCounters);
        }
      }
      didHydrateRef.current = true;
    })();
  }, []);

  // Theme class sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    writeJson(STORAGE_KEYS.THEME, theme);
  }, [theme]);

  // Persist to localStorage
  useEffect(() => {
    writeJson(STORAGE_KEYS.LOCAL_FOLDERS, localFolders);
  }, [localFolders]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.FOLDER_GROUPS, folderGroups);
  }, [folderGroups]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.PROJECT_ORDER, projectOrder);
  }, [projectOrder]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.TRASHED_TASKS, trashedTasks);
  }, [trashedTasks]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.EXPANDED_FOLDERS, expandedFolderIds);
  }, [expandedFolderIds]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.ACTIVE_FOCUS_ITEM, activeFocusItem);
  }, [activeFocusItem]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.SESSIONS, sessions);
  }, [sessions]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.CALENDAR_EVENTS, calendarEvents);
  }, [calendarEvents]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.HIDDEN_CALENDARS, hiddenCalendarIds);
  }, [hiddenCalendarIds]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.COUNTDOWNS, countdowns);
  }, [countdowns]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.HABITS, habits);
  }, [habits]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.PROCRASTINATIONS, procrastinations);
  }, [procrastinations]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.CATEGORIES, categories);
  }, [categories]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.COUNTERS, recordIdCounters);
  }, [recordIdCounters]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.POMODORO_SETTINGS, pomodoroSettings);
  }, [pomodoroSettings]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.TIMER_MODE, timerMode);
  }, [timerMode]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.COUNTDOWN_DURATION, countdownTargetSeconds);
  }, [countdownTargetSeconds]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.NAV_TAB_ORDER, navTabOrder);
  }, [navTabOrder]);
  useEffect(() => {
    writeJson(STORAGE_KEYS.SPLIT_LAYOUT, splitLayout);
  }, [splitLayout]);

  const orderedTopNavItems = useMemo(() => {
    const byId = new Map(TOP_NAV_ITEMS.map((item) => [item.id, item]));
    return navTabOrder
      .map((id) => byId.get(id))
      .filter((item): item is (typeof TOP_NAV_ITEMS)[number] => Boolean(item));
  }, [navTabOrder]);

  const handleReorderNavTab = useCallback((draggedId: AppTab, targetId: AppTab) => {
    if (draggedId === targetId) return;
    setNavTabOrder((prev) => {
      const fromIdx = prev.indexOf(draggedId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const buildSnapshot = useCallback((): CadenceWorkspaceSnapshot => {
    return {
      version: 2,
      app: 'Candence',
      exportedAt: new Date().toISOString(),
      theme,
      folderGroups,
      projectOrder,
      localFolders,
      trashedTasks,
      expandedFolderIds,
      habits,
      countdowns,
      sessions,
      calendarEvents,
      procrastinations,
      customCategories: categories,
      recordIdCounters,
      pomodoroSettings,
      timerMode,
      countdownTargetSeconds,
    };
  }, [
    theme,
    folderGroups,
    projectOrder,
    localFolders,
    trashedTasks,
    expandedFolderIds,
    habits,
    countdowns,
    sessions,
    calendarEvents,
    procrastinations,
    categories,
    recordIdCounters,
    pomodoroSettings,
    timerMode,
    countdownTargetSeconds,
  ]);

  // Debounced IndexedDB & optional Documents folder sync
  useEffect(() => {
    if (!didHydrateRef.current) return;
    const handle = window.setTimeout(() => {
      const snap = buildSnapshot();
      void saveOfflineWorkspaceSnapshot(snap);
      if (localFolderState.status === 'connected') {
        void syncSnapshotToLocalFolder(snap, false).then(setLocalFolderState);
      }
    }, 600);
    return () => window.clearTimeout(handle);
  }, [buildSnapshot, localFolderState.status]);

  // Helper to allocate monotonic Record IDs
  const nextRecordId = useCallback(
    (kind: 'task' | 'habit' | 'procrastination'): string => {
      const prefix = kind === 'task' ? 'TSK' : kind === 'habit' ? 'HAB' : 'PRC';
      const current = recordIdCounters[kind] || 1;
      setRecordIdCounters((prev) => ({
        ...prev,
        [kind]: (prev[kind] || current) + 1,
      }));
      return formatRecordId(prefix, current);
    },
    [recordIdCounters],
  );

  // Ordered folders
  const orderedFolders = useMemo(() => {
    const orderMap = new Map(projectOrder.map((id, i) => [id, i]));
    return [...localFolders].sort((a, b) => {
      const ia = orderMap.has(a.id) ? orderMap.get(a.id)! : 9999;
      const ib = orderMap.has(b.id) ? orderMap.get(b.id)! : 9999;
      return ia - ib;
    });
  }, [localFolders, projectOrder]);

  // Flat open task list for standalone Eisenhower Matrix tab
  const allOpenTasksForMatrix = useMemo(() => {
    const list: Array<{ task: ProjectTask; projectTitle: string }> = [];
    for (const f of orderedFolders) {
      for (const t of f.tasks) {
        if (!t.deletedAt && t.status !== 'completed') {
          list.push({ task: t, projectTitle: f.title });
        }
      }
    }
    return list;
  }, [orderedFolders]);

  // Timer target duration & display seconds
  const currentPhaseDurationSeconds = useMemo(() => {
    if (timerMode === 'countdown') return Math.max(10, countdownTargetSeconds);
    if (timerMode === 'pomodoro') {
      if (pomodoroPhase === 'shortBreak') return pomodoroSettings.shortBreakMinutes * 60;
      if (pomodoroPhase === 'longBreak') return pomodoroSettings.longBreakMinutes * 60;
      return pomodoroSettings.focusMinutes * 60;
    }
    return 0;
  }, [timerMode, countdownTargetSeconds, pomodoroPhase, pomodoroSettings]);

  const displaySeconds = useMemo(() => {
    if (timerMode === 'stopwatch') return elapsedSeconds;
    return Math.max(0, currentPhaseDurationSeconds - elapsedSeconds);
  }, [timerMode, elapsedSeconds, currentPhaseDurationSeconds]);

  const todaySessions = useMemo(
    () => sessions.filter((s) => isTodayLocal(s.endTime)),
    [sessions],
  );
  const todaySeconds = useMemo(
    () => todaySessions.reduce((acc, s) => acc + s.durationSeconds, 0),
    [todaySessions],
  );
  const completedPomodorosToday = useMemo(
    () => todaySessions.filter((s) => s.timerMode === 'pomodoro').length,
    [todaySessions],
  );

  // Stop & log finished focus session locally
  const handleStopAndLogSession = useCallback(async () => {
    const secs = elapsedSeconds;
    setIsTimerRunning(false);
    setElapsedSeconds(0);
    const startIso =
      sessionStartIsoRef.current || new Date(Date.now() - secs * 1000).toISOString();
    sessionStartIsoRef.current = null;

    if (secs < 1 || (timerMode === 'pomodoro' && pomodoroPhase !== 'focus')) {
      return;
    }

    const endIso = new Date().toISOString();
    const startClock = normalizeHHMM(startIso);
    const endClock = normalizeHHMM(endIso);
    const addMin = Math.max(1, Math.round((secs / 60) * 10) / 10);

    // Resolve snapshot metadata for Excel export & speed analytics
    let snapshotPlannedMin = activeFocusItem?.plannedDurationMin;
    let snapshotExcelCat = activeFocusItem?.category;
    let snapshotTags = activeFocusItem?.tags;
    if (activeFocusItem && activeFocusItem.source !== 'habit') {
      for (const f of localFolders) {
        const found = f.tasks.find(
          (t) =>
            t.id === activeFocusItem.id ||
            `${t.source}:${t.id}` === activeFocusItem.id ||
            (activeFocusItem.googleTaskId && t.id === activeFocusItem.googleTaskId),
        );
        if (found) {
          snapshotPlannedMin = snapshotPlannedMin ?? found.plannedDurationMin;
          snapshotExcelCat = snapshotExcelCat || found.category;
          snapshotTags = snapshotTags || found.tags;
          break;
        }
      }
    }

    const record: SessionRecord = {
      id: generateId(),
      taskId: activeFocusItem?.id || 'general-focus',
      taskTitle: activeFocusItem?.title || 'Focus Session',
      category: activeFocusItem?.projectLabel || 'General',
      source: activeFocusItem?.source || 'local-task',
      timerMode,
      startTime: startIso,
      endTime: endIso,
      durationSeconds: secs,
      plannedDurationMin: snapshotPlannedMin,
      excelCategory: snapshotExcelCat,
      tags: snapshotTags,
      syncStatus: 'synced',
      calendarName: 'Local Offline',
    };
    setSessions((prev) => [record, ...prev]);

    // Update task duration/start/status OR habit independent per-day start/end/duration
    if (activeFocusItem) {
      if (activeFocusItem.source === 'habit' || activeFocusItem.habitId) {
        const targetHabitId =
          activeFocusItem.habitId || activeFocusItem.id.replace(/^habit:/, '');
        const logStartDate = toYmdDate(startIso) || getLocalTodayYmd();
        const logEndDate = toYmdDate(endIso) || getLocalTodayYmd();
        const logDate = logEndDate;

        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== targetHabitId) return h;
            const existing = h.completions[logDate];
            const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
            const durationUnit = isMeasurable ? getHabitDurationUnit(h.unit) : null;

            let logValue: number | undefined;
            if (isMeasurable) {
              if (durationUnit === 'minutes') {
                logValue = Math.round((secs / 60) * 10) / 10;
              } else if (durationUnit === 'hours') {
                logValue = Math.round((secs / 3600) * 100) / 100;
              } else {
                logValue = 0;
              }
            } else {
              logValue = 1;
            }

            const newLog: HabitLogEntry = {
              id: generateId(),
              startDate: logStartDate,
              startTime: startClock || endClock || '00:00',
              endDate: logEndDate,
              endTime: endClock || startClock || '00:00',
              durationMin: addMin,
              value: logValue,
              loggedAt: endIso,
              sessionId: record.id,
            };

            const nextLogs = [...getExistingHabitLogs(h, logDate, existing), newLog];
            const summary = summarizeHabitLogs(h, logDate, nextLogs, existing);
            if (!summary) return h;

            return {
              ...h,
              completions: {
                ...h.completions,
                [logDate]: summary,
              },
            };
          }),
        );
      } else {
        setLocalFolders((prev) =>
          prev.map((f) => ({
            ...f,
            tasks: f.tasks.map((t) => {
              const matches =
                t.id === activeFocusItem.id ||
                `${t.source}:${t.id}` === activeFocusItem.id ||
                (activeFocusItem.googleTaskId && t.id === activeFocusItem.googleTaskId);
              if (!matches) return t;
              return {
                ...t,
                durationMin: Math.round(((t.durationMin || 0) + addMin) * 10) / 10,
                startTime: t.startTime || startClock || undefined,
                endTime: t.status === 'completed' ? t.endTime || endClock || undefined : t.endTime,
                workflowStatus: t.status === 'completed' ? 'Done' : 'In Progress',
                kanbanStage:
                  t.status === 'completed'
                    ? 'done'
                    : t.kanbanStage === 'todo'
                      ? 'in_progress'
                      : t.kanbanStage,
                updatedAt: endIso,
              };
            }),
          })),
        );
      }
    }

    setStatusBanner({
      type: 'success',
      title: 'Focus session saved offline',
      detail: `Logged ${Math.max(1, Math.round(secs / 60))}m for "${record.taskTitle}".`,
    });
  }, [elapsedSeconds, timerMode, pomodoroPhase, activeFocusItem, localFolders]);

  // Timer tick
  useEffect(() => {
    if (!isTimerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (timerMode !== 'stopwatch' && next >= currentPhaseDurationSeconds) {
          playCompletionChime();
          if (timerMode === 'pomodoro') {
            if (pomodoroPhase === 'focus') {
              void handleStopAndLogSession();
              const isLong = pomodoroCycle % pomodoroSettings.cyclesBeforeLongBreak === 0;
              setPomodoroPhase(isLong ? 'longBreak' : 'shortBreak');
              if (pomodoroSettings.autoStartNext) {
                setIsTimerRunning(true);
              }
            } else {
              setPomodoroPhase('focus');
              setPomodoroCycle((c) => c + 1);
              setIsTimerRunning(pomodoroSettings.autoStartNext);
            }
          } else {
            void handleStopAndLogSession();
          }
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    isTimerRunning,
    timerMode,
    currentPhaseDurationSeconds,
    pomodoroPhase,
    pomodoroCycle,
    pomodoroSettings,
    handleStopAndLogSession,
  ]);

  const markItemStartedForFocus = useCallback((item: FocusItem) => {
    const startClock = getNowHHMM();
    const nowIso = new Date().toISOString();
    if (item.source === 'habit' || item.habitId) {
      const targetHabitId = item.habitId || item.id.replace(/^habit:/, '');
      const today = getLocalTodayYmd();
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== targetHabitId) return h;
          const existing = h.completions[today];
          return {
            ...h,
            completions: {
              ...h.completions,
              [today]: {
                ...existing,
                completedAt: existing?.completedAt || nowIso,
                value: existing?.value,
                slotIds: existing?.slotIds,
                slotCompletions: existing?.slotCompletions,
                notes: existing?.notes,
                durationMin: existing?.durationMin,
                startDate: existing?.startDate,
                endDate: existing?.endDate,
                startTime: existing?.startTime || startClock,
                endTime: existing?.endTime,
                logs: existing?.logs,
                status: existing?.status === 'Done' ? 'Done' : 'In Progress',
              },
            },
          };
        }),
      );
      return;
    }

    setLocalFolders((prev) =>
      prev.map((f) => ({
        ...f,
        tasks: f.tasks.map((t) => {
          const matches =
            t.id === item.id ||
            `${t.source}:${t.id}` === item.id ||
            (item.googleTaskId && t.id === item.googleTaskId);
          if (!matches || t.status === 'completed') return t;
          return {
            ...t,
            workflowStatus: 'In Progress',
            kanbanStage: t.kanbanStage === 'todo' ? 'in_progress' : t.kanbanStage,
            startTime: t.startTime || startClock,
            updatedAt: nowIso,
          };
        }),
      })),
    );
  }, []);

  const handleCompleteActiveFocusItem = useCallback(async () => {
    if (!activeFocusItem) return;
    if (elapsedSeconds >= 1) {
      await handleStopAndLogSession();
    } else {
      setIsTimerRunning(false);
      setElapsedSeconds(0);
      sessionStartIsoRef.current = null;
    }

    const endClock = getNowHHMM();
    const nowIso = new Date().toISOString();

    if (activeFocusItem.source === 'habit' || activeFocusItem.habitId) {
      const targetHabitId =
        activeFocusItem.habitId || activeFocusItem.id.replace(/^habit:/, '');
      const today = getLocalTodayYmd();
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== targetHabitId) return h;
          const existing = h.completions[today];
          const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
          const existingLogs = getExistingHabitLogs(h, today, existing);
          const nextLogs =
            elapsedSeconds >= 1 || existingLogs.length > 0
              ? existingLogs
              : [
                  {
                    id: generateId(),
                    startDate: today,
                    startTime: existing?.startTime || endClock,
                    endDate: today,
                    endTime: endClock,
                    value: isMeasurable ? h.targetValue : 1,
                    loggedAt: nowIso,
                  },
                ];
          return {
            ...h,
            completions: {
              ...h.completions,
              [today]: {
                ...existing,
                completedAt: nowIso,
                value: isMeasurable ? h.targetValue : existing?.value,
                slotIds: h.routineSlots?.length
                  ? h.routineSlots.map((s) => s.id)
                  : existing?.slotIds,
                slotCompletions: existing?.slotCompletions,
                notes: existing?.notes,
                durationMin: existing?.durationMin,
                startDate: existing?.startDate,
                endDate: existing?.endDate,
                startTime: existing?.startTime || endClock,
                endTime: endClock,
                logs: nextLogs,
                status: 'Done',
              },
            },
          };
        }),
      );
      setStatusBanner({
        type: 'success',
        title: 'Habit marked Done for today',
        detail: `Completed "${activeFocusItem.title}" at ${endClock}.`,
      });
    } else {
      setLocalFolders((prev) =>
        prev.map((f) => ({
          ...f,
          tasks: f.tasks.map((t) => {
            const matches =
              t.id === activeFocusItem.id ||
              `${t.source}:${t.id}` === activeFocusItem.id ||
              (activeFocusItem.googleTaskId && t.id === activeFocusItem.googleTaskId);
            if (!matches) return t;
            return {
              ...t,
              status: 'completed',
              workflowStatus: 'Done',
              kanbanStage: 'done',
              startTime: t.startTime || endClock,
              endTime: endClock,
              completedAt: nowIso,
              updatedAt: nowIso,
            };
          }),
        })),
      );
      setStatusBanner({
        type: 'success',
        title: 'Task completed',
        detail: `Marked "${activeFocusItem.title}" as Done at ${endClock}.`,
      });
    }
  }, [activeFocusItem, elapsedSeconds, handleStopAndLogSession]);

  const handleStartTimer = () => {
    if (!sessionStartIsoRef.current) {
      sessionStartIsoRef.current = new Date().toISOString();
    }
    if (activeFocusItem) {
      markItemStartedForFocus(activeFocusItem);
    }
    setIsTimerRunning(true);
    setIsFocusBarDismissed(false);
  };

  const handlePauseTimer = () => {
    setIsTimerRunning(false);
  };

  const handleDiscardTimer = () => {
    setIsTimerRunning(false);
    setElapsedSeconds(0);
    sessionStartIsoRef.current = null;
  };

  const handleSkipPomodoroPhase = () => {
    setIsTimerRunning(false);
    setElapsedSeconds(0);
    sessionStartIsoRef.current = null;
    if (pomodoroPhase === 'focus') {
      const isLong = pomodoroCycle % pomodoroSettings.cyclesBeforeLongBreak === 0;
      setPomodoroPhase(isLong ? 'longBreak' : 'shortBreak');
    } else {
      setPomodoroPhase('focus');
      setPomodoroCycle((c) => c + 1);
    }
  };

  const handleConfirmStartFocus = (
    item: FocusItem,
    mode: TimerMode,
    countdownSeconds?: number,
  ) => {
    setTimerMode(mode);
    if (mode === 'countdown' && countdownSeconds && countdownSeconds > 0) {
      setCountdownTargetSeconds(countdownSeconds);
    }
    if (mode === 'pomodoro') {
      setPomodoroPhase('focus');
    }
    setActiveFocusItem(item);
    setIsFocusBarDismissed(false);
    setElapsedSeconds(0);
    sessionStartIsoRef.current = new Date().toISOString();
    markItemStartedForFocus(item);
    setIsTimerRunning(true);
    setPendingFocusStart(null);
  };

  const handleSelectFocusItem = (item: FocusItem, autoStart = false) => {
    if (autoStart) {
      setPendingFocusStart(item);
      return;
    }
    setActiveFocusItem(item);
    setIsFocusBarDismissed(false);
  };

  // Folder / Project CRUD
  const handleCreateFolderGroup = (name: string, accent: CountdownAccent) => {
    setFolderGroups((prev) => [...prev, { id: generateId(), name, accent, projectIds: [] }]);
  };

  const handleRenameFolderGroup = (groupId: string, newName: string) => {
    setFolderGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, name: newName } : g)));
  };

  const handleDeleteFolderGroup = (groupId: string) => {
    setFolderGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  const handleCreateProject = async (title: string, targetGroupId?: string) => {
    const newId = `local-${generateId()}`;
    const newFolder: ProjectFolder = {
      id: newId,
      title: title.trim(),
      source: 'local',
      accent: 'blue',
      tasks: [],
      updatedAt: new Date().toISOString(),
    };
    setLocalFolders((prev) => [...prev, newFolder]);
    setExpandedFolderIds((prev) => ({ ...prev, [newId]: true }));
    if (targetGroupId) {
      setFolderGroups((prev) =>
        prev.map((g) =>
          g.id === targetGroupId ? { ...g, projectIds: [...g.projectIds, newId] } : g,
        ),
      );
    }
  };

  const handleRenameProject = async (projectId: string, newTitle: string) => {
    setLocalFolders((prev) =>
      prev.map((f) => (f.id === projectId ? { ...f, title: newTitle.trim() } : f)),
    );
  };

  const handleMoveProjectToGroup = (projectId: string, targetGroupId: string | null) => {
    setFolderGroups((prev) =>
      prev.map((g) => {
        const cleaned = g.projectIds.filter((id) => id !== projectId);
        if (targetGroupId && g.id === targetGroupId) {
          return { ...g, projectIds: [...cleaned, projectId] };
        }
        return { ...g, projectIds: cleaned };
      }),
    );
  };

  const handleReorderFolderGroup = (draggedGroupId: string, targetGroupId: string) => {
    setFolderGroups((prev) => {
      const idxA = prev.findIndex((g) => g.id === draggedGroupId);
      const idxB = prev.findIndex((g) => g.id === targetGroupId);
      if (idxA === -1 || idxB === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idxA, 1);
      copy.splice(idxB, 0, moved);
      return copy;
    });
  };

  const handleMoveProjectToPosition = (
    projectId: string,
    targetGroupId: string | null,
    targetProjectId?: string,
  ) => {
    handleMoveProjectToGroup(projectId, targetGroupId);
    if (targetProjectId) {
      setProjectOrder(() => {
        const ids = orderedFolders.map((f) => f.id).filter((id) => id !== projectId);
        const targetIdx = ids.indexOf(targetProjectId);
        if (targetIdx === -1) ids.push(projectId);
        else ids.splice(targetIdx, 0, projectId);
        return ids;
      });
    }
  };

  // Task CRUD (Google-Calendar-style Planned Schedule + App-Managed Status & Times)
  const handleAddTask = async (
    folderId: string,
    input: {
      title: string;
      priority: PriorityLevel;
      plannedDate?: string;
      plannedTime?: string;
      plannedDurationMin?: number;
      due?: string;
      parentId?: string;
      tags?: string[];
      category?: string;
    },
  ) => {
    const newTask: ProjectTask = {
      id: generateId(),
      recordId: nextRecordId('task'),
      listId: folderId,
      title: input.title.trim(),
      category: input.category || categories[0] || 'Work',
      plannedDate: input.plannedDate,
      plannedTime: input.plannedTime,
      plannedDurationMin: input.plannedDurationMin,
      due: input.due,
      status: 'needsAction',
      workflowStatus: 'Not Started',
      parentId: input.parentId,
      priority: input.priority,
      kanbanStage: 'todo',
      tags: input.tags || [],
      source: 'local',
      updatedAt: new Date().toISOString(),
    };
    setLocalFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, tasks: [...f.tasks, newTask] } : f)),
    );
  };

  const handleToggleTaskComplete = async (task: ProjectTask) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const nowClock = getNowHHMM(now);
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId
          ? {
              ...f,
              tasks: f.tasks.map((t) => {
                if (t.id !== task.id) return t;
                const willComplete = t.status !== 'completed';
                if (willComplete) {
                  return {
                    ...t,
                    status: 'completed',
                    workflowStatus: 'Done',
                    kanbanStage: 'done',
                    endTime: nowClock,
                    completedAt: nowIso,
                    updatedAt: nowIso,
                  };
                }
                const isActivelyFocused =
                  Boolean(activeFocusItem) &&
                  isTimerRunning &&
                  (t.id === activeFocusItem!.id ||
                    `${t.source}:${t.id}` === activeFocusItem!.id ||
                    activeFocusItem!.googleTaskId === t.id);
                const hasProgress = Boolean((t.durationMin && t.durationMin > 0) || isActivelyFocused);
                return {
                  ...t,
                  status: 'needsAction',
                  workflowStatus: hasProgress ? 'In Progress' : 'Not Started',
                  kanbanStage: hasProgress ? 'in_progress' : 'todo',
                  endTime: undefined,
                  completedAt: undefined,
                  updatedAt: nowIso,
                };
              }),
            }
          : f,
      ),
    );
  };

  const applyTaskUpdateImmediate = (
    task: ProjectTask,
    updates: {
      title: string;
      priority: PriorityLevel;
      plannedDate?: string;
      plannedTime?: string;
      plannedDurationMin?: number;
      startTime?: string;
      endTime?: string;
      due?: string;
      notes?: string;
      tags?: string[];
      category?: string;
      targetListId?: string;
    },
    overrideWorkflowStatus?: SpreadsheetTaskStatus,
  ) => {
    const nowIso = new Date().toISOString();
    const destListId = updates.targetListId || task.listId;
    const nextStartTime =
      'startTime' in updates ? updates.startTime?.trim() || undefined : task.startTime;
    const nextEndTime =
      'endTime' in updates ? updates.endTime?.trim() || undefined : task.endTime;
    let nextDurationMin = task.durationMin;
    if (
      nextStartTime &&
      nextEndTime &&
      (nextStartTime !== task.startTime || nextEndTime !== task.endTime)
    ) {
      const computed = calculateDurationMin(nextStartTime, nextEndTime);
      if (typeof computed === 'number' && computed > 0) {
        nextDurationMin = computed;
      }
    }

    const nextTask: ProjectTask = {
      ...task,
      title: updates.title,
      priority: updates.priority,
      plannedDate: updates.plannedDate,
      plannedTime: updates.plannedTime,
      plannedDurationMin: updates.plannedDurationMin,
      startTime: nextStartTime,
      endTime: nextEndTime,
      durationMin: nextDurationMin,
      due: updates.due,
      notes: updates.notes,
      tags: updates.tags,
      category: updates.category ?? task.category,
      workflowStatus: overrideWorkflowStatus ?? task.workflowStatus,
      listId: destListId,
      updatedAt: nowIso,
    };

    if (destListId !== task.listId) {
      setLocalFolders((prev) =>
        prev.map((f) => {
          if (f.id === task.listId) {
            return { ...f, tasks: f.tasks.filter((t) => t.id !== task.id) };
          }
          if (f.id === destListId) {
            return { ...f, tasks: [...f.tasks, nextTask] };
          }
          return f;
        }),
      );
    } else {
      setLocalFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? { ...f, tasks: f.tasks.map((t) => (t.id === task.id ? nextTask : t)) }
            : f,
        ),
      );
    }
  };

  const handleUpdateTask = async (
    task: ProjectTask,
    updates: {
      title: string;
      priority: PriorityLevel;
      plannedDate?: string;
      plannedTime?: string;
      plannedDurationMin?: number;
      startTime?: string;
      endTime?: string;
      due?: string;
      notes?: string;
      tags?: string[];
      category?: string;
      targetListId?: string;
    },
  ) => {
    // If Planned Date changed from an existing date to a different date, ask why first
    if (task.plannedDate && updates.plannedDate && updates.plannedDate !== task.plannedDate) {
      setPendingDateChange({
        task,
        oldPlannedDate: task.plannedDate,
        newPlannedDate: updates.plannedDate,
        pendingUpdates: updates,
      });
      return;
    }
    applyTaskUpdateImmediate(task, updates);
  };

  const handleRescheduleTaskDue = async (task: ProjectTask, newPlannedYmd?: string) => {
    if (task.plannedDate && newPlannedYmd && newPlannedYmd !== task.plannedDate) {
      setPendingDateChange({
        task,
        oldPlannedDate: task.plannedDate,
        newPlannedDate: newPlannedYmd,
      });
      return;
    }
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId
          ? {
              ...f,
              tasks: f.tasks.map((t) =>
                t.id === task.id
                  ? {
                      ...t,
                      plannedDate: newPlannedYmd,
                      updatedAt: new Date().toISOString(),
                    }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  const handleResolveDateChangeAsWrongDate = () => {
    if (!pendingDateChange) return;
    const { task, newPlannedDate, pendingUpdates } = pendingDateChange;
    if (pendingUpdates) {
      applyTaskUpdateImmediate(task, { ...pendingUpdates, plannedDate: newPlannedDate });
    } else {
      setLocalFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? {
                ...f,
                tasks: f.tasks.map((t) =>
                  t.id === task.id
                    ? { ...t, plannedDate: newPlannedDate, updatedAt: new Date().toISOString() }
                    : t,
                ),
              }
            : f,
        ),
      );
    }
    setPendingDateChange(null);
  };

  const handleResolveDateChangeAsEarlier = (note: string) => {
    if (!pendingDateChange) return;
    const { task, oldPlannedDate, newPlannedDate, pendingUpdates } = pendingDateChange;
    const trimmedNote = note.trim() || `Planned earlier (${oldPlannedDate} → ${newPlannedDate})`;
    const baseNotes = (pendingUpdates ? pendingUpdates.notes : task.notes)?.trim() || '';
    const mergedNotes = baseNotes
      ? baseNotes.includes(trimmedNote)
        ? baseNotes
        : `${baseNotes}\n${trimmedNote}`
      : trimmedNote;

    if (pendingUpdates) {
      applyTaskUpdateImmediate(task, {
        ...pendingUpdates,
        plannedDate: newPlannedDate,
        notes: mergedNotes,
      });
    } else {
      setLocalFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? {
                ...f,
                tasks: f.tasks.map((t) =>
                  t.id === task.id
                    ? {
                        ...t,
                        plannedDate: newPlannedDate,
                        notes: mergedNotes,
                        updatedAt: new Date().toISOString(),
                      }
                    : t,
                ),
              }
            : f,
        ),
      );
    }
    setPendingDateChange(null);
    setStatusBanner({
      type: 'success',
      title: 'Moved to earlier date',
      detail: `Saved note on "${pendingUpdates?.title || task.title}".`,
    });
  };

  const handleResolveDateChangeAsProcrastinated = (clickedAtIso: string) => {
    if (!pendingDateChange) return;
    const { task, oldPlannedDate, newPlannedDate, pendingUpdates } = pendingDateChange;
    if (pendingUpdates) {
      applyTaskUpdateImmediate(
        task,
        { ...pendingUpdates, plannedDate: newPlannedDate },
        'Rescheduled',
      );
    } else {
      setLocalFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? {
                ...f,
                tasks: f.tasks.map((t) =>
                  t.id === task.id
                    ? {
                        ...t,
                        plannedDate: newPlannedDate,
                        workflowStatus: 'Rescheduled',
                        updatedAt: new Date().toISOString(),
                      }
                    : t,
                ),
              }
            : f,
        ),
      );
    }
    const folderName = localFolders.find((f) => f.id === task.listId)?.title || '';
    const startedDate = new Date(clickedAtIso);
    const validStart = Number.isNaN(startedDate.getTime()) ? new Date() : startedDate;
    setPendingDateChange(null);
    setEditingProcrastination(null);
    setPendingProcrastination({
      taskId: task.id,
      taskName: pendingUpdates?.title || task.title,
      category: pendingUpdates?.category || task.category || categories[0] || 'Work',
      folderName,
      tags: pendingUpdates?.tags || task.tags || [],
      oldPlannedDate,
      newPlannedDate,
      promptStartedAt: validStart.toISOString(),
      promptStartTime: getNowHHMM(validStart),
    });
    setIsProcrastinationModalOpen(true);
  };

  const handleMoveQuadrant = async (task: ProjectTask, quadrant: EisenhowerQuadrant) => {
    const priorityMap: Record<EisenhowerQuadrant, PriorityLevel> = {
      q1: 'high',
      q2: 'medium',
      q3: 'low',
      q4: 'none',
    };
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId
          ? {
              ...f,
              tasks: f.tasks.map((t) =>
                t.id === task.id
                  ? { ...t, quadrant, priority: priorityMap[quadrant], updatedAt: new Date().toISOString() }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  const handleMoveKanbanStage = async (task: ProjectTask, stage: KanbanStage) => {
    const workflowMap: Record<KanbanStage, SpreadsheetTaskStatus> = {
      todo: 'Not Started',
      in_progress: 'In Progress',
      review: 'In Progress',
      done: 'Done',
    };
    const now = new Date();
    const nowIso = now.toISOString();
    const nowClock = getNowHHMM(now);
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId
          ? {
              ...f,
              tasks: f.tasks.map((t) =>
                t.id === task.id
                  ? {
                      ...t,
                      kanbanStage: stage,
                      status: stage === 'done' ? 'completed' : 'needsAction',
                      workflowStatus: workflowMap[stage],
                      startTime:
                        stage === 'in_progress' || stage === 'review'
                          ? t.startTime || nowClock
                          : t.startTime,
                      endTime: stage === 'done' ? t.endTime || nowClock : undefined,
                      completedAt: stage === 'done' ? t.completedAt || nowIso : undefined,
                      updatedAt: nowIso,
                    }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  const handleDropTaskToProject = async (taskId: string, fromListId: string, toListId: string) => {
    if (fromListId === toListId) return;
    setLocalFolders((prev) => {
      const fromFolder = prev.find((f) => f.id === fromListId);
      const task = fromFolder?.tasks.find((t) => t.id === taskId);
      if (!task) return prev;
      return prev.map((f) => {
        if (f.id === fromListId) return { ...f, tasks: f.tasks.filter((t) => t.id !== taskId) };
        if (f.id === toListId) return { ...f, tasks: [...f.tasks, { ...task, listId: toListId }] };
        return f;
      });
    });
  };

  const handlePlaceTask = async (params: {
    taskId: string;
    fromListId: string;
    targetListId: string;
    targetParentId?: string;
    previousTaskId?: string;
  }) => {
    const { taskId, fromListId, targetListId, targetParentId, previousTaskId } = params;
    setLocalFolders((prev) => {
      const source = prev.find((f) => f.id === fromListId);
      const task = source?.tasks.find((t) => t.id === taskId);
      if (!task) return prev;
      const moved: ProjectTask = { ...task, listId: targetListId, parentId: targetParentId };
      return prev.map((f) => {
        let nextTasks = f.id === fromListId ? f.tasks.filter((t) => t.id !== taskId) : [...f.tasks];
        if (f.id === targetListId) {
          if (previousTaskId) {
            const pIdx = nextTasks.findIndex((t) => t.id === previousTaskId);
            if (pIdx >= 0) nextTasks.splice(pIdx + 1, 0, moved);
            else nextTasks.push(moved);
          } else {
            nextTasks.unshift(moved);
          }
        }
        return { ...f, tasks: nextTasks };
      });
    });
  };

  const handleMoveTask = async (task: ProjectTask, direction: 'up' | 'down') => {
    setLocalFolders((prev) =>
      prev.map((f) => {
        if (f.id !== task.listId) return f;
        const idx = f.tasks.findIndex((t) => t.id === task.id);
        if (idx === -1) return f;
        const target = direction === 'up' ? idx - 1 : idx + 1;
        if (target < 0 || target >= f.tasks.length) return f;
        const next = [...f.tasks];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...f, tasks: next };
      }),
    );
  };

  const handleTrashTask = async (task: ProjectTask) => {
    const deleted: ProjectTask = { ...task, deletedAt: new Date().toISOString() };
    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId ? { ...f, tasks: f.tasks.filter((t) => t.id !== task.id) } : f,
      ),
    );
    setTrashedTasks((prev) => [deleted, ...prev]);
  };

  const handleRestoreTask = async (task: ProjectTask) => {
    setTrashedTasks((prev) => prev.filter((t) => t.id !== task.id));
    const restored: ProjectTask = { ...task, deletedAt: undefined };
    setLocalFolders((prev) => {
      const exists = prev.some((f) => f.id === task.listId);
      const targetId = exists ? task.listId : prev[0]?.id;
      if (!targetId) return prev;
      return prev.map((f) =>
        f.id === targetId ? { ...f, tasks: [...f.tasks, { ...restored, listId: targetId }] } : f,
      );
    });
  };

  const handlePermanentDeleteTask = async (task: ProjectTask) => {
    setTrashedTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  // Habits CRUD
  const handleCreateHabit = (input: HabitCreatePayload) => {
    const newHabit: Habit = {
      id: generateId(),
      recordId: nextRecordId('habit'),
      title: input.title,
      category: input.category || categories[0] || 'Health',
      tags: input.tags || [],
      accent: input.accent,
      icon: input.icon,
      frequency: input.frequency,
      daysOfWeek: input.daysOfWeek,
      timesPerWeek: input.timesPerWeek,
      specificDates: input.specificDates,
      timeOfDay: input.timeOfDay,
      scheduledTime: input.scheduledTime,
      endTime: input.endTime,
      routineSlots: input.routineSlots,
      habitType: input.habitType,
      targetValue: input.targetValue,
      unit: input.unit,
      createdAt: new Date().toISOString(),
      completions: {},
    };
    setHabits((prev) => [...prev, newHabit]);
  };

  const handleUpdateHabit = (habitId: string, updates: HabitCreatePayload) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? {
              ...h,
              ...updates,
              category: updates.category ?? h.category,
              tags: updates.tags ?? h.tags,
            }
          : h,
      ),
    );
  };

  const handleDeleteHabit = (habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
  };

  const handleToggleHabitDate = (habitId: string, ymd: string) => {
    const nowIso = formatManilaOffsetIso(new Date());
    const nowClock = getNowHHMM();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const nextComp = { ...h.completions };
        if (nextComp[ymd]) {
          delete nextComp[ymd];
        } else {
          const log: HabitLogEntry = {
            id: generateId(),
            startDate: ymd,
            startTime: nowClock,
            endDate: ymd,
            endTime: nowClock,
            value: 1,
            loggedAt: nowIso,
          };
          nextComp[ymd] = {
            completedAt: nowIso,
            startTime: nowClock,
            endTime: nowClock,
            logs: [log],
            status: 'Done',
          };
        }
        return { ...h, completions: nextComp };
      }),
    );
  };

  const handleToggleHabitSlot = (habitId: string, ymd: string, slotId: string) => {
    const nowIso = formatManilaOffsetIso(new Date());
    const nowClock = getNowHHMM();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const existing = h.completions[ymd];
        const prevIds = existing?.slotIds || [];
        const has = prevIds.includes(slotId);
        const nextIds = has ? prevIds.filter((id) => id !== slotId) : [...prevIds, slotId];
        const nextSlotCompletions = { ...(existing?.slotCompletions || {}) };
        if (has) delete nextSlotCompletions[slotId];
        else nextSlotCompletions[slotId] = { completedAt: nowIso };
        const nextComp = { ...h.completions };
        if (nextIds.length === 0) {
          delete nextComp[ymd];
        } else {
          const slotLabel = h.routineSlots?.find((s) => s.id === slotId)?.label;
          const prevLogs = existing?.logs || [];
          const nextLogs = has
            ? prevLogs.filter((l) => l.notes !== slotLabel)
            : [
                ...prevLogs,
                {
                  id: generateId(),
                  startDate: ymd,
                  startTime: nowClock,
                  endDate: ymd,
                  endTime: nowClock,
                  value: 1,
                  notes: slotLabel,
                  loggedAt: nowIso,
                },
              ];
          nextComp[ymd] = {
            ...existing,
            completedAt: nowIso,
            slotIds: nextIds,
            slotCompletions: nextSlotCompletions,
            startTime: existing?.startTime || nowClock,
            endTime: nowClock,
            logs: nextLogs,
            status: nextIds.length >= (h.routineSlots?.length || 1) ? 'Done' : 'In Progress',
          };
        }
        return { ...h, completions: nextComp };
      }),
    );
  };

  const handleLogHabitValue = (habitId: string, ymd: string, value: number) => {
    const nowIso = formatManilaOffsetIso(new Date());
    const nowClock = getNowHHMM();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const nextComp = { ...h.completions };
        if (value <= 0) {
          delete nextComp[ymd];
        } else {
          const existing = nextComp[ymd];
          const prevLogs = getExistingHabitLogs(h, ymd, existing);
          const prevSum = prevLogs.reduce((sum, l) => sum + (l.value || 0), 0);
          const delta = Math.round((value - prevSum) * 100) / 100;
          if (delta > 0) {
            const newLog: HabitLogEntry = {
              id: generateId(),
              startDate: ymd,
              startTime: nowClock,
              endDate: ymd,
              endTime: nowClock,
              value: delta,
              loggedAt: nowIso,
            };
            const summary = summarizeHabitLogs(h, ymd, [...prevLogs, newLog], existing);
            if (summary) nextComp[ymd] = summary;
          } else {
            const target = h.targetValue || 1;
            nextComp[ymd] = {
              ...existing,
              completedAt: nowIso,
              value,
              startTime: existing?.startTime || nowClock,
              endTime: nowClock,
              logs: prevLogs.length > 0 ? prevLogs : undefined,
              status: value >= target ? 'Done' : 'In Progress',
            };
          }
        }
        return { ...h, completions: nextComp };
      }),
    );
  };

  const handleLogHabitEntry = (habitId: string, ymd: string, payload: HabitLogSavePayload) => {
    const nowIso = formatManilaOffsetIso(new Date());
    const nowClock = getNowHHMM();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const existing = h.completions[ymd];
        const prevLogs = getExistingHabitLogs(h, ymd, existing);
        const startDate = toYmdDate(payload.startDate) || ymd;
        const endDate = toYmdDate(payload.endDate) || ymd;
        const endTime = normalizeHHMM(payload.endTime) || nowClock;
        const startTime = normalizeHHMM(payload.startTime) || endTime;
        const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;

        const newLog: HabitLogEntry = {
          id: generateId(),
          startDate,
          startTime,
          endDate,
          endTime,
          durationMin: payload.durationMin,
          value: isMeasurable ? payload.value : 1,
          notes: payload.notes,
          loggedAt: nowIso,
        };

        const summary = summarizeHabitLogs(h, ymd, [...prevLogs, newLog], existing);
        if (!summary) return h;

        const nextComp = { ...h.completions };
        nextComp[ymd] = summary;
        return { ...h, completions: nextComp };
      }),
    );
  };

  const handleDeleteHabitLog = (habitId: string, ymd: string, logId: string) => {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const existing = h.completions[ymd];
        if (!existing) return h;
        const prevLogs = getExistingHabitLogs(h, ymd, existing);
        const remaining = prevLogs.filter((l) => l.id !== logId);
        const nextComp = { ...h.completions };
        if (remaining.length === 0) {
          delete nextComp[ymd];
        } else {
          const summary = summarizeHabitLogs(h, ymd, remaining, existing);
          if (summary) nextComp[ymd] = summary;
          else delete nextComp[ymd];
        }
        return { ...h, completions: nextComp };
      }),
    );
  };

  const handleClearHabitEntry = (habitId: string, ymd: string) => {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const nextComp = { ...h.completions };
        delete nextComp[ymd];
        return { ...h, completions: nextComp };
      }),
    );
  };

  // Procrastination CRUD
  const handleSaveProcrastination = (payload: {
    id?: string;
    taskId?: string;
    taskName: string;
    category: string;
    folderName?: string;
    tags?: string[];
    dateLogged: string;
    oldPlannedDate: string;
    newPlannedDate: string;
    startTime?: string;
    endTime?: string;
    durationMin?: number;
    promptStartedAt?: string;
    loggedAt?: string;
    reason: string;
    actionNotes: string;
  }) => {
    const daysDelayed = calculateDaysDelayed(payload.oldPlannedDate, payload.newPlannedDate);
    if (payload.id) {
      setProcrastinations((prev) =>
        prev.map((p) =>
          p.id === payload.id ? { ...p, ...payload, daysDelayed } : p,
        ),
      );
    } else {
      const entry: ProcrastinationEntry = {
        id: generateId(),
        recordId: nextRecordId('procrastination'),
        dateLogged: payload.dateLogged,
        taskId: payload.taskId,
        taskName: payload.taskName,
        category: payload.category,
        folderName: payload.folderName,
        tags: payload.tags,
        oldPlannedDate: payload.oldPlannedDate,
        newPlannedDate: payload.newPlannedDate,
        daysDelayed,
        startTime: payload.startTime,
        endTime: payload.endTime,
        durationMin: payload.durationMin,
        promptStartedAt: payload.promptStartedAt,
        loggedAt: payload.loggedAt,
        reason: payload.reason,
        actionNotes: payload.actionNotes,
        createdAt: new Date().toISOString(),
      };
      setProcrastinations((prev) => [entry, ...prev]);
    }
    setPendingProcrastination(null);
    setEditingProcrastination(null);
  };

  const handleDeleteProcrastination = (id: string) => {
    setProcrastinations((prev) => prev.filter((p) => p.id !== id));
  };

  // Local Calendar Event CRUD
  const handleSaveCalendarEvent = async (input: {
    existingEvent?: UpcomingCalendarEvent;
    calendarId: string;
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    isAllDay: boolean;
  }) => {
    const calDef = LOCAL_CALENDARS.find((c) => c.id === input.calendarId) || LOCAL_CALENDARS[0];
    if (input.existingEvent) {
      setCalendarEvents((prev) =>
        prev.map((ev) =>
          ev.id === input.existingEvent!.id
            ? {
                ...ev,
                calendarId: calDef.id,
                calendarName: calDef.summary,
                calendarColor: calDef.backgroundColor,
                summary: input.summary,
                description: input.description,
                start: input.startIso,
                end: input.endIso,
                isAllDay: input.isAllDay,
                canEdit: true,
              }
            : ev,
        ),
      );
    } else {
      const newEv: UpcomingCalendarEvent = {
        id: generateId(),
        calendarId: calDef.id,
        calendarName: calDef.summary,
        calendarColor: calDef.backgroundColor,
        canEdit: true,
        summary: input.summary,
        description: input.description,
        start: input.startIso,
        end: input.endIso,
        isAllDay: input.isAllDay,
      };
      setCalendarEvents((prev) => [...prev, newEv]);
    }
    setIsEventModalOpen(false);
    setEditingEvent(null);
  };

  const handleDeleteCalendarEvent = async (ev: UpcomingCalendarEvent) => {
    setCalendarEvents((prev) => prev.filter((e) => e.id !== ev.id));
    setIsEventModalOpen(false);
    setEditingEvent(null);
  };

  const handleRescheduleEvent = async (
    ev: UpcomingCalendarEvent,
    newStartIso: string,
    newEndIso: string,
  ) => {
    setCalendarEvents((prev) =>
      prev.map((e) => (e.id === ev.id ? { ...e, start: newStartIso, end: newEndIso } : e)),
    );
  };

  // Countdowns CRUD
  const handleAddCountdown = async (input: {
    title: string;
    targetIso: string;
    accent: CountdownAccent;
    saveToGoogleCalendar: boolean;
  }) => {
    const newC: EventCountdown = {
      id: generateId(),
      title: input.title,
      targetIso: input.targetIso,
      accent: input.accent,
    };
    setCountdowns((prev) => [...prev, newC]);
    if (input.saveToGoogleCalendar) {
      await handleSaveCalendarEvent({
        calendarId: 'local-milestones',
        summary: input.title,
        description: 'Countdown milestone',
        startIso: input.targetIso,
        endIso: new Date(new Date(input.targetIso).getTime() + 3600000).toISOString(),
        isAllDay: false,
      });
    }
  };

  const handlePinCalendarEvent = (ev: UpcomingCalendarEvent, accent: CountdownAccent = 'indigo') => {
    setCountdowns((prev) => {
      if (prev.some((c) => c.calendarEventId === ev.id)) return prev;
      return [
        ...prev,
        {
          id: generateId(),
          title: ev.summary,
          targetIso: ev.start,
          accent,
          calendarId: ev.calendarId,
          calendarEventId: ev.id,
          calendarName: ev.calendarName,
        },
      ];
    });
  };

  const handlePinTaskAsCountdown = (
    task: ProjectTask,
    folderTitle: string,
    targetIso?: string,
    accent: CountdownAccent = 'violet',
  ) => {
    const resolvedIso = (() => {
      if (targetIso) return targetIso;
      const dateStr = task.plannedDate || task.due;
      if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [year, month, day] = dateStr.split('-').map(Number);
        let hour = 9;
        let minute = 0;
        if (task.plannedTime && /^\d{2}:\d{2}/.test(task.plannedTime)) {
          const [h, m] = task.plannedTime.split(':').map(Number);
          if (Number.isFinite(h) && Number.isFinite(m)) {
            hour = h;
            minute = m;
          }
        }
        return formatManilaOffsetIso(makeManilaDate(year, month, day, hour, minute, 0));
      }
      const fallback = new Date(Date.now() + 60 * 60 * 1000);
      fallback.setSeconds(0, 0);
      return formatManilaOffsetIso(fallback);
    })();

    const alreadyExists = countdowns.some((c) => c.taskId === task.id);
    if (alreadyExists) {
      setStatusBanner({
        type: 'info',
        title: 'Task already pinned',
        detail: `"${task.title}" is already in Event Countdowns.`,
      });
      return;
    }

    setCountdowns((prev) => [
      ...prev,
      {
        id: generateId(),
        title: task.title,
        targetIso: resolvedIso,
        accent,
        taskId: task.id,
        listId: task.listId,
        folderName: folderTitle,
        plannedDurationMin: task.plannedDurationMin,
        category: task.category,
        tags: task.tags,
        priority: task.priority,
      },
    ]);
    setStatusBanner({
      type: 'success',
      title: 'Task pinned as countdown',
      detail: `Counting down to "${task.title}".`,
    });
  };

  // Local folder backup handlers
  const handleApplySnapshot = (snap: CadenceWorkspaceSnapshot) => {
    if (snap.theme) setTheme(snap.theme);
    if (Array.isArray(snap.localFolders)) setLocalFolders(snap.localFolders);
    if (Array.isArray(snap.folderGroups)) setFolderGroups(snap.folderGroups);
    if (Array.isArray(snap.projectOrder)) setProjectOrder(snap.projectOrder);
    if (Array.isArray(snap.trashedTasks)) setTrashedTasks(snap.trashedTasks);
    if (snap.expandedFolderIds) setExpandedFolderIds(snap.expandedFolderIds);
    if (Array.isArray(snap.habits)) setHabits(snap.habits);
    if (Array.isArray(snap.countdowns)) setCountdowns(snap.countdowns);
    if (Array.isArray(snap.sessions)) setSessions(snap.sessions);
    if (Array.isArray(snap.calendarEvents)) setCalendarEvents(snap.calendarEvents);
    if (Array.isArray(snap.procrastinations)) setProcrastinations(snap.procrastinations);
    if (Array.isArray(snap.customCategories) && snap.customCategories.length > 0) {
      setCategories(snap.customCategories);
    }
    if (snap.recordIdCounters) setRecordIdCounters(snap.recordIdCounters);
    if (snap.pomodoroSettings) setPomodoroSettings(snap.pomodoroSettings);
  };

  const handleConnectDocumentsFolder = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const state = await connectDocumentsAppFolder(buildSnapshot());
      setLocalFolderState(state);
      setLocalFolderMessage({ type: 'success', text: `Synced to ${state.folderLabel}.` });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to link Documents folder.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleSyncDocumentsFolderNow = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const state = await syncSnapshotToLocalFolder(buildSnapshot(), true);
      setLocalFolderState(state);
      setLocalFolderMessage({ type: 'success', text: 'Local folder backup updated.' });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Sync failed.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleRestoreDocumentsFolder = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const snap = await restoreSnapshotFromLocalFolder();
      handleApplySnapshot(snap);
      setLocalFolderMessage({ type: 'success', text: 'Workspace restored from folder.' });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Restore failed.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleDisconnectDocumentsFolder = async () => {
    await disconnectLocalFolder();
    setLocalFolderState({
      isSupported: isDirectoryPickerSupported(),
      status: isDirectoryPickerSupported() ? 'disconnected' : 'unsupported',
      folderLabel: null,
      lastSyncedAt: null,
    });
    setLocalFolderMessage({ type: 'success', text: 'Documents folder unlinked.' });
  };

  const handleExportBackupFile = () => {
    downloadWorkspaceBackup(buildSnapshot());
    setLocalFolderMessage({ type: 'success', text: 'Exported JSON backup.' });
  };

  const handleImportBackupFile = async (file: File) => {
    try {
      const snap = await parseWorkspaceBackupFile(file);
      handleApplySnapshot(snap);
      setLocalFolderMessage({ type: 'success', text: 'Restored workspace from JSON backup.' });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid backup file.',
      });
    }
  };

  const handleAddCategory = (name: string) => {
    setCategories((prev) => (prev.some((c) => c.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]));
  };

  const handleRemoveCategory = (name: string) => {
    setCategories((prev) => (prev.length <= 1 ? prev : prev.filter((c) => c !== name)));
  };

  const notifyBanner = (type: 'success' | 'info' | 'error', title: string, detail: string) => {
    setStatusBanner({ type, title, detail });
  };

  const showActiveBar =
    Boolean(activeFocusItem || isTimerRunning || elapsedSeconds > 0) &&
    !isFocusBarDismissed &&
    activeTab !== 'timer' &&
    !(activeTab === 'split' && (splitLayout.left === 'timer' || splitLayout.right === 'timer'));

  const renderTabContent = (tab: AppTab, inSplit = false) => {
    const wrapClass = inSplit ? 'w-full' : 'mx-auto max-w-7xl';
    switch (tab) {
      case 'dashboard':
        return (
          <div className={`${wrapClass} space-y-6`}>
            <EventCountdowns
              countdowns={countdowns}
              upcomingEvents={calendarEvents}
              folders={orderedFolders}
              writableCalendars={LOCAL_CALENDARS}
              variant="dashboard"
              onOpenFullTab={() => setActiveTab('countdowns')}
              onAddNewCountdown={handleAddCountdown}
              onPinCalendarEvent={handlePinCalendarEvent}
              onPinTask={handlePinTaskAsCountdown}
              onUnpinCountdown={(id) => setCountdowns((prev) => prev.filter((c) => c.id !== id))}
              onReorderCountdown={(id, dir) => {
                setCountdowns((prev) => {
                  const idx = prev.findIndex((c) => c.id === id);
                  const t = dir === 'left' ? idx - 1 : idx + 1;
                  if (idx < 0 || t < 0 || t >= prev.length) return prev;
                  const copy = [...prev];
                  const [m] = copy.splice(idx, 1);
                  copy.splice(t, 0, m);
                  return copy;
                });
              }}
              onStartFocusFromCountdown={(item) => handleSelectFocusItem(item, true)}
            />

            <div className={inSplit ? 'space-y-6' : 'grid grid-cols-1 gap-6 xl:grid-cols-3'}>
              <div className={inSplit ? 'space-y-6' : 'space-y-6 xl:col-span-2'}>
                <DailyTimeline
                  events={calendarEvents}
                  hiddenCalendarIds={hiddenCalendarIds}
                  folders={orderedFolders}
                  habits={habits}
                  activeFocusId={activeFocusItem?.id || null}
                  isTimerRunning={isTimerRunning}
                  liveTimerSeconds={elapsedSeconds}
                  onStartFocusItem={(item) => handleSelectFocusItem(item, true)}
                  onEditEvent={(ev) => {
                    setEditingEvent(ev);
                    setEventModalSlotStart(null);
                    setIsEventModalOpen(true);
                  }}
                  onPinCountdown={(ev) => handlePinCalendarEvent(ev)}
                  onToggleHabitDate={handleToggleHabitDate}
                  onToggleHabitSlot={handleToggleHabitSlot}
                />
              </div>

              <div className="space-y-6">
                <QuickHabitsCard
                  habits={habits}
                  habitsCalendarLabel="Local offline"
                  onToggleHabitToday={handleToggleHabitDate}
                  onToggleHabitSlot={handleToggleHabitSlot}
                  onLogHabitValue={handleLogHabitValue}
                  onLogHabitEntry={handleLogHabitEntry}
                  onDeleteHabitLog={handleDeleteHabitLog}
                  onClearHabitEntry={handleClearHabitEntry}
                  onQuickAddHabit={handleCreateHabit}
                  onStartHabitTimer={(habit) =>
                    handleSelectFocusItem(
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
                  onOpenHabitsTab={() => setActiveTab('habits')}
                />
              </div>
            </div>
          </div>
        );

      case 'calendar':
        return (
          <div className={wrapClass}>
            <FullCalendarView
              calendars={LOCAL_CALENDARS}
              hiddenCalendarIds={hiddenCalendarIds}
              events={calendarEvents}
              folders={orderedFolders}
              habits={habits}
              viewMode={calendarViewMode}
              anchorDate={calendarAnchorDate}
              onChangeViewMode={setCalendarViewMode}
              onChangeAnchorDate={setCalendarAnchorDate}
              onToggleCalendarVisibility={(id) =>
                setHiddenCalendarIds((prev) => ({ ...prev, [id]: !prev[id] }))
              }
              onSelectEvent={(ev) => {
                setEditingEvent(ev);
                setEventModalSlotStart(null);
                setIsEventModalOpen(true);
              }}
              onCreateFromSlot={(slotDate) => {
                setEditingEvent(null);
                setEventModalSlotStart(slotDate);
                setIsEventModalOpen(true);
              }}
              onSelectTaskForFocus={(task, folderTitle) =>
                handleSelectFocusItem(
                  {
                    id: task.id,
                    title: task.title,
                    projectLabel: folderTitle,
                    source: 'local-task',
                    priority: task.priority,
                    category: task.category,
                    tags: task.tags,
                    plannedDurationMin: task.plannedDurationMin,
                  },
                  true,
                )
              }
              onRescheduleEvent={handleRescheduleEvent}
              onRescheduleTaskDue={handleRescheduleTaskDue}
              onToggleHabitDate={handleToggleHabitDate}
              onToggleHabitSlot={handleToggleHabitSlot}
              onOpenHabitsTab={() => setActiveTab('habits')}
            />
          </div>
        );

      case 'tasks':
        return (
          <div className={wrapClass}>
            <ProjectFolders
              folderGroups={folderGroups}
              folders={orderedFolders}
              trashedTasks={trashedTasks}
              events={calendarEvents}
              hiddenCalendarIds={hiddenCalendarIds}
              activeFilter={sidebarFilter}
              taskViewMode={taskViewMode}
              activeFocusId={activeFocusItem?.id || null}
              isTimerRunning={isTimerRunning}
              elapsedTimerSeconds={elapsedSeconds}
              liveTimerSeconds={elapsedSeconds}
              expandedFolderIds={expandedFolderIds}
              categories={categories}
              onChangeTaskViewMode={setTaskViewMode}
              onToggleFolder={(id) =>
                setExpandedFolderIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }))
              }
              onCreateFolderGroup={handleCreateFolderGroup}
              onRenameFolderGroup={handleRenameFolderGroup}
              onDeleteFolderGroup={handleDeleteFolderGroup}
              onCreateProject={handleCreateProject}
              onRenameProject={handleRenameProject}
              onMoveProjectToGroup={handleMoveProjectToGroup}
              onDropTaskToProject={handleDropTaskToProject}
              onPlaceTask={handlePlaceTask}
              onMoveQuadrant={handleMoveQuadrant}
              onMoveKanbanStage={handleMoveKanbanStage}
              onRescheduleTaskDue={handleRescheduleTaskDue}
              onSelectFocusItem={handleSelectFocusItem}
              onPinTaskAsCountdown={handlePinTaskAsCountdown}
              onAddTask={handleAddTask}
              onToggleComplete={handleToggleTaskComplete}
              onUpdateTask={handleUpdateTask}
              onMoveTask={handleMoveTask}
              onTrashTask={handleTrashTask}
              onRestoreTask={handleRestoreTask}
              onPermanentDeleteTask={handlePermanentDeleteTask}
              onEmptyTrash={() => setTrashedTasks([])}
            />
          </div>
        );

      case 'matrix':
        return (
          <div className={`${wrapClass} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Eisenhower Matrix
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag tasks across quadrants to prioritize urgently vs. importantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTaskViewMode('list');
                  setActiveTab('tasks');
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.06]"
              >
                Open Task Folders
              </button>
            </div>
            <EisenhowerMatrix
              tasks={allOpenTasksForMatrix}
              activeFocusId={activeFocusItem?.id || null}
              onMoveQuadrant={handleMoveQuadrant}
              onToggleComplete={handleToggleTaskComplete}
              onSelectFocusItem={handleSelectFocusItem}
              onEditTask={() => setActiveTab('tasks')}
            />
          </div>
        );

      case 'timer':
        return (
          <div className={`${inSplit ? 'w-full' : 'mx-auto max-w-5xl'} space-y-6`}>
            <TimerPanel
              mode={timerMode}
              pomodoroPhase={pomodoroPhase}
              pomodoroCycle={pomodoroCycle}
              completedPomodorosToday={completedPomodorosToday}
              pomodoroSettings={pomodoroSettings}
              countdownTargetSeconds={countdownTargetSeconds}
              activeItem={activeFocusItem}
              displaySeconds={displaySeconds}
              elapsedSeconds={elapsedSeconds}
              isRunning={isTimerRunning}
              isSaving={false}
              todaySeconds={todaySeconds}
              todaySessionCount={todaySessions.length}
              statusBanner={statusBanner}
              onChangeMode={(m) => {
                setIsTimerRunning(false);
                setElapsedSeconds(0);
                setTimerMode(m);
              }}
              onUpdatePomodoroSettings={setPomodoroSettings}
              onSetCountdownDuration={setCountdownTargetSeconds}
              onSkipPomodoroPhase={handleSkipPomodoroPhase}
              onStart={handleStartTimer}
              onPause={handlePauseTimer}
              onStop={() => void handleStopAndLogSession()}
              canCompleteItem={Boolean(
                activeFocusItem &&
                  activeFocusItem.source !== 'calendar-event' &&
                  activeFocusItem.source !== 'countdown',
              )}
              onCompleteItem={() => void handleCompleteActiveFocusItem()}
              onDiscard={handleDiscardTimer}
              onDismissBanner={() => setStatusBanner(null)}
            />
            <SessionHistory
              sessions={sessions}
              onDeleteSession={(id) => setSessions((prev) => prev.filter((s) => s.id !== id))}
            />
          </div>
        );

      case 'habits':
      case 'habit_matrix':
        return (
          <div className={wrapClass}>
            <HabitsView
              habits={habits}
              folders={orderedFolders}
              categories={categories}
              onToggleHabitDate={handleToggleHabitDate}
              onToggleHabitSlot={handleToggleHabitSlot}
              onLogHabitValue={handleLogHabitValue}
              onLogHabitEntry={handleLogHabitEntry}
              onDeleteHabitLog={handleDeleteHabitLog}
              onClearHabitEntry={handleClearHabitEntry}
              onToggleTaskComplete={handleToggleTaskComplete}
              onSelectFocusItem={handleSelectFocusItem}
              onCreateHabit={handleCreateHabit}
              onUpdateHabit={handleUpdateHabit}
              onDeleteHabit={handleDeleteHabit}
              onOpenSettings={() => setActiveTab('settings')}
              subView={tab === 'habit_matrix' ? 'matrix' : habitSubView}
              onChangeSubView={(v) => {
                setHabitSubView(v);
                if (!inSplit) {
                  if (v === 'matrix') setActiveTab('habit_matrix');
                  else setActiveTab('habits');
                }
              }}
            />
          </div>
        );

      case 'countdowns':
        return (
          <div className={wrapClass}>
            <EventCountdowns
              countdowns={countdowns}
              upcomingEvents={calendarEvents}
              folders={orderedFolders}
              writableCalendars={LOCAL_CALENDARS}
              variant="full"
              onAddNewCountdown={handleAddCountdown}
              onPinCalendarEvent={handlePinCalendarEvent}
              onPinTask={handlePinTaskAsCountdown}
              onUnpinCountdown={(id) => setCountdowns((prev) => prev.filter((c) => c.id !== id))}
              onReorderCountdown={(id, dir) => {
                setCountdowns((prev) => {
                  const idx = prev.findIndex((c) => c.id === id);
                  const t = dir === 'left' ? idx - 1 : idx + 1;
                  if (idx < 0 || t < 0 || t >= prev.length) return prev;
                  const copy = [...prev];
                  const [m] = copy.splice(idx, 1);
                  copy.splice(t, 0, m);
                  return copy;
                });
              }}
              onStartFocusFromCountdown={(item) => handleSelectFocusItem(item, true)}
            />
          </div>
        );

      case 'analytics':
        return (
          <div className={`${wrapClass} space-y-6`}>
            <AnalyticsView
              sessions={sessions}
              folders={orderedFolders}
              habits={habits}
              procrastinations={procrastinations}
              onAddProcrastination={() => {
                setEditingProcrastination(null);
                setPendingProcrastination(null);
                setIsProcrastinationModalOpen(true);
              }}
              onEditProcrastination={(entry) => {
                setPendingProcrastination(null);
                setEditingProcrastination(entry);
                setIsProcrastinationModalOpen(true);
              }}
              onDeleteProcrastination={handleDeleteProcrastination}
              onOpenExport={() => setActiveTab('settings')}
            />
            <SessionHistory
              sessions={sessions}
              onDeleteSession={(id) => setSessions((prev) => prev.filter((s) => s.id !== id))}
            />
          </div>
        );

      case 'settings':
        return (
          <SettingsView
            theme={theme}
            onChangeTheme={setTheme}
            pomodoroSettings={pomodoroSettings}
            localFolderState={localFolderState}
            isLocalFolderBusy={isLocalFolderBusy}
            localFolderMessage={localFolderMessage}
            folders={orderedFolders}
            habits={habits}
            procrastinations={procrastinations}
            sessions={sessions}
            categories={categories}
            onAddCategory={handleAddCategory}
            onRemoveCategory={handleRemoveCategory}
            onOpenAddProcrastination={() => {
              setEditingProcrastination(null);
              setPendingProcrastination(null);
              setIsProcrastinationModalOpen(true);
            }}
            onConnectDocumentsFolder={handleConnectDocumentsFolder}
            onSyncDocumentsFolderNow={handleSyncDocumentsFolderNow}
            onRestoreDocumentsFolder={handleRestoreDocumentsFolder}
            onDisconnectDocumentsFolder={handleDisconnectDocumentsFolder}
            onExportBackupFile={handleExportBackupFile}
            onImportBackupFile={handleImportBackupFile}
            onUpdatePomodoroSettings={setPomodoroSettings}
            onNotify={notifyBanner}
          />
        );

      case 'guide':
        return <GuideView onNavigateTab={setActiveTab} />;

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#111318] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Header with exact requested tab order */}
      <header className="safe-top sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-white/[0.07] dark:bg-[#171A21]/95">
        <div className="flex h-13 items-center justify-between gap-2 px-2.5 sm:px-4">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) setIsDesktopSidebarOpen((v) => !v);
                else setIsMobileSidebarOpen((v) => !v);
              }}
              aria-label="Toggle workspace sidebar"
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2 text-left"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 font-display text-xs font-bold text-white shadow-sm">
                C
              </span>
              <span className="hidden sm:inline font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Candence
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <OfflineIndicator variant="badge" />
            <button
              type="button"
              onClick={() => {
                setEditingProcrastination(null);
                setPendingProcrastination(null);
                setIsProcrastinationModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-300 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Log Delay</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle theme"
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Draggable top navigation bar (persists user sort order locally) */}
        <nav
          aria-label="Primary navigation"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-slate-200/70 px-2.5 py-1.5 dark:border-white/[0.06] sm:px-4"
        >
          {orderedTopNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isDragging = draggingNavTab === item.id;
            const isDragOver = dragOverNavTab === item.id && draggingNavTab !== item.id;
            return (
              <button
                key={item.id}
                type="button"
                draggable
                onDragStart={(e) => {
                  setDraggingNavTab(item.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', item.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverNavTab !== item.id) setDragOverNavTab(item.id);
                }}
                onDragLeave={() => {
                  if (dragOverNavTab === item.id) setDragOverNavTab(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = (e.dataTransfer.getData('text/plain') || draggingNavTab) as AppTab | '';
                  if (sourceId) handleReorderNavTab(sourceId, item.id);
                  setDraggingNavTab(null);
                  setDragOverNavTab(null);
                }}
                onDragEnd={() => {
                  setDraggingNavTab(null);
                  setDragOverNavTab(null);
                }}
                title="Drag to reorder tab"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'habit_matrix') setHabitSubView('matrix');
                  if (item.id === 'habits') setHabitSubView('all');
                }}
                className={`inline-flex shrink-0 cursor-grab items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all active:cursor-grabbing ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100'
                } ${isDragging ? 'opacity-45' : ''} ${
                  isDragOver ? 'ring-2 ring-blue-500/70 ring-offset-1 dark:ring-offset-[#171A21]' : ''
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Dismissible Status Banner */}
      {statusBanner && (
        <div className="mx-auto mt-3 w-full max-w-7xl px-3 sm:px-5">
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              statusBanner.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : statusBanner.type === 'error'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="font-semibold">{statusBanner.title}</span>
              <span className="hidden sm:inline opacity-85 truncate">{statusBanner.detail}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Shell */}
      <div className="flex flex-1 min-h-0">
        <Sidebar
          isDesktopOpen={isDesktopSidebarOpen}
          isMobileOpen={isMobileSidebarOpen}
          activeTab={activeTab}
          calendarViewMode={calendarViewMode}
          taskViewMode={taskViewMode}
          folderGroups={folderGroups}
          projects={orderedFolders}
          trashedCount={trashedTasks.length}
          calendars={LOCAL_CALENDARS}
          hiddenCalendarIds={hiddenCalendarIds}
          activeFilter={sidebarFilter}
          habitSubView={habitSubView}
          onCloseDesktop={() => setIsDesktopSidebarOpen(false)}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            if (tab === 'habit_matrix') setHabitSubView('matrix');
          }}
          onOpenHabitsSubView={(v) => {
            setHabitSubView(v);
            setActiveTab(v === 'matrix' ? 'habit_matrix' : 'habits');
          }}
          onOpenCalendarMode={(mode) => {
            setCalendarViewMode(mode);
            setActiveTab('calendar');
          }}
          onSelectFilter={(filter, viewOverride) => {
            setSidebarFilter(filter);
            if (viewOverride) setTaskViewMode(viewOverride);
            setActiveTab('tasks');
          }}
          onToggleCalendarVisibility={(id) =>
            setHiddenCalendarIds((prev) => ({ ...prev, [id]: !prev[id] }))
          }
          onDropTaskToProject={handleDropTaskToProject}
          onReorderFolderGroup={handleReorderFolderGroup}
          onMoveProjectToPosition={handleMoveProjectToPosition}
          onOpenNewProject={() => {
            setActiveTab('tasks');
          }}
        />

        <main className={`flex-1 min-w-0 px-3 py-4 sm:px-6 sm:py-6 ${showActiveBar ? 'pb-28' : 'pb-10'}`}>
          {activeTab === 'split' ? (
            <div className="mx-auto max-w-[1800px] space-y-4">
              {/* Split View Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-xs dark:border-white/[0.07] dark:bg-[#171A21]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <Columns2 className="h-4 w-4 text-sky-500" />
                    Split View
                  </span>

                  <label className="sr-only" htmlFor="split-left-select">
                    Left pane view
                  </label>
                  <select
                    id="split-left-select"
                    value={splitLayout.left}
                    onChange={(e) =>
                      setSplitLayout((prev) => ({ ...prev, left: e.target.value as AppTab }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
                  >
                    {SPLIT_PANE_OPTIONS.map((opt) => (
                      <option key={`left-${opt.id}`} value={opt.id}>
                        Left: {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      setSplitLayout((prev) => ({
                        ...prev,
                        left: prev.right,
                        right: prev.left,
                      }))
                    }
                    title="Swap left and right views"
                    aria-label="Swap left and right views"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-white/[0.08] dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </button>

                  <label className="sr-only" htmlFor="split-right-select">
                    Right pane view
                  </label>
                  <select
                    id="split-right-select"
                    value={splitLayout.right}
                    onChange={(e) =>
                      setSplitLayout((prev) => ({ ...prev, right: e.target.value as AppTab }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-white/[0.08] dark:bg-[#111318] dark:text-slate-100"
                  >
                    {SPLIT_PANE_OPTIONS.map((opt) => (
                      <option key={`right-${opt.id}`} value={opt.id}>
                        Right: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-white/[0.08] dark:bg-[#111318]">
                  {(
                    [
                      { id: '40-60', label: '40 / 60' },
                      { id: '50-50', label: '50 / 50' },
                      { id: '60-40', label: '60 / 40' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSplitLayout((prev) => ({ ...prev, ratio: opt.id }))}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium tabular-nums transition-colors ${
                        splitLayout.ratio === opt.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dual Side-by-Side Workspace Panes */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {(
                  [
                    {
                      side: 'left' as const,
                      tab: splitLayout.left,
                      colClass:
                        splitLayout.ratio === '60-40'
                          ? 'lg:col-span-7'
                          : splitLayout.ratio === '40-60'
                            ? 'lg:col-span-5'
                            : 'lg:col-span-6',
                    },
                    {
                      side: 'right' as const,
                      tab: splitLayout.right,
                      colClass:
                        splitLayout.ratio === '60-40'
                          ? 'lg:col-span-5'
                          : splitLayout.ratio === '40-60'
                            ? 'lg:col-span-7'
                            : 'lg:col-span-6',
                    },
                  ] as const
                ).map(({ side, tab, colClass }) => {
                  const meta = SPLIT_PANE_OPTIONS.find((item) => item.id === tab);
                  const PaneIcon = meta?.icon || LayoutDashboard;
                  return (
                    <section
                      key={side}
                      aria-label={`${side} split pane`}
                      className={`${colClass} flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 dark:border-white/[0.08] dark:bg-[#14171F] lg:max-h-[calc(100vh-11.5rem)]`}
                    >
                      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/70 bg-white px-3.5 py-2 dark:border-white/[0.07] dark:bg-[#171A21]">
                        <div className="flex items-center gap-2 min-w-0">
                          <PaneIcon className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                          <select
                            aria-label={`Choose view for ${side} pane`}
                            value={tab}
                            onChange={(e) =>
                              setSplitLayout((prev) => ({
                                ...prev,
                                [side]: e.target.value as AppTab,
                              }))
                            }
                            className="bg-transparent text-xs font-semibold text-slate-900 outline-none dark:text-slate-100 cursor-pointer"
                          >
                            {SPLIT_PANE_OPTIONS.map((opt) => (
                              <option
                                key={`${side}-hdr-${opt.id}`}
                                value={opt.id}
                                className="bg-white text-slate-900 dark:bg-[#171A21] dark:text-slate-100"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab(tab)}
                          title={`Open ${meta?.label || tab} full screen`}
                          aria-label={`Open ${meta?.label || tab} full screen`}
                          className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-white"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-4">
                        {renderTabContent(tab, true)}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            renderTabContent(activeTab, false)
          )}
        </main>
      </div>

      {/* Persistent Active Focus Bar */}
      <ActiveFocusBar
        visible={showActiveBar}
        isMinimized={isFocusBarMinimized}
        activeItem={activeFocusItem}
        mode={timerMode}
        pomodoroPhase={pomodoroPhase}
        pomodoroCycle={pomodoroCycle}
        cyclesBeforeLongBreak={pomodoroSettings.cyclesBeforeLongBreak}
        countdownTargetSeconds={countdownTargetSeconds}
        displaySeconds={displaySeconds}
        elapsedSeconds={elapsedSeconds}
        isRunning={isTimerRunning}
        isSaving={false}
        onToggleMinimize={() => setIsFocusBarMinimized((v) => !v)}
        onChangeMode={(m) => {
          setIsTimerRunning(false);
          setElapsedSeconds(0);
          setTimerMode(m);
        }}
        onSetCountdownDuration={setCountdownTargetSeconds}
        onStart={handleStartTimer}
        onPause={handlePauseTimer}
        onStop={handleStopAndLogSession}
        canCompleteItem={Boolean(
          activeFocusItem &&
            activeFocusItem.source !== 'calendar-event' &&
            activeFocusItem.source !== 'countdown',
        )}
        onCompleteItem={handleCompleteActiveFocusItem}
        onDiscard={handleDiscardTimer}
        onSkipPomodoroPhase={handleSkipPomodoroPhase}
        onOpenTimerTab={() => setActiveTab('timer')}
        onCloseBar={() => setIsFocusBarDismissed(true)}
      />

      {/* Local Calendar Event Modal */}
      <CalendarEventModal
        isOpen={isEventModalOpen}
        editingEvent={editingEvent}
        initialSlotStart={eventModalSlotStart}
        writableCalendars={LOCAL_CALENDARS}
        folders={orderedFolders}
        onClose={() => {
          setIsEventModalOpen(false);
          setEditingEvent(null);
        }}
        onSaveEvent={handleSaveCalendarEvent}
        onDeleteEvent={handleDeleteCalendarEvent}
        onCreateTaskFromSlot={async (folderId, input) => {
          await handleAddTask(folderId, {
            title: input.title,
            priority: input.priority,
            plannedDate: input.plannedDate || getLocalTodayYmd(),
            plannedTime: input.plannedTime,
            plannedDurationMin: input.plannedDurationMin,
            due: input.due,
          });
        }}
        onStartFocusFromEvent={(ev) =>
          handleSelectFocusItem(
            {
              id: ev.id,
              title: ev.summary,
              projectLabel: ev.calendarName,
              source: 'calendar-event',
            },
            true,
          )
        }
        onPinEventAsCountdown={(ev) => handlePinCalendarEvent(ev)}
      />

      {/* Wrong Date vs. Earlier vs. Procrastinated Prompt Modal */}
      <DateChangeReasonModal
        pending={pendingDateChange}
        onChooseWrongDate={handleResolveDateChangeAsWrongDate}
        onChooseEarlier={handleResolveDateChangeAsEarlier}
        onChooseProcrastinated={handleResolveDateChangeAsProcrastinated}
        onCancel={() => setPendingDateChange(null)}
      />

      {/* Timer Mode Prompt before starting focus */}
      <StartFocusPromptModal
        pendingItem={pendingFocusStart}
        defaultMode={timerMode}
        pomodoroSettings={pomodoroSettings}
        defaultCountdownSeconds={countdownTargetSeconds}
        onConfirm={handleConfirmStartFocus}
        onCancel={() => setPendingFocusStart(null)}
      />

      {/* Procrastination / Reschedule Prompt Modal */}
      <ProcrastinationModal
        isOpen={isProcrastinationModalOpen}
        initialData={pendingProcrastination}
        editingEntry={editingProcrastination}
        categories={categories}
        onClose={() => {
          setIsProcrastinationModalOpen(false);
          setPendingProcrastination(null);
          setEditingProcrastination(null);
        }}
        onSave={handleSaveProcrastination}
      />

      <OfflineIndicator offsetBottom={showActiveBar} />
    </div>
  );
}
