import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  CheckCircle2,
  CloudOff,
  Columns3,
  ExternalLink,
  Flame,
  FolderPlus,
  Grid2X2,
  Grid3X3,
  Hourglass,
  LayoutDashboard,
  ListTodo,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Square,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { ActiveFocusBar } from './components/ActiveFocusBar';
import { AnalyticsView } from './components/AnalyticsView';
import { CalendarEventModal } from './components/CalendarEventModal';
import { CalendarSettings } from './components/CalendarSettings';
import { ConfirmModal } from './components/ConfirmModal';
import { DailyTimeline } from './components/DailyTimeline';
import { EventCountdowns } from './components/EventCountdowns';
import { FullCalendarView } from './components/FullCalendarView';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { HabitsView } from './components/HabitsView';
import {
  HabitSyncTimeModal,
  PendingHabitSyncPrompt,
} from './components/HabitSyncTimeModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectFolders } from './components/ProjectFolders';
import { PWAInstallButton } from './components/PWAInstallButton';
import { HabitCreatePayload, QuickHabitsCard } from './components/QuickHabitsCard';
import { SessionHistory } from './components/SessionHistory';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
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
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
  reconnectGoogleCalendar,
} from './services/googleAuth';
import {
  CalendarApiError,
  createCalendarEvent,
  createCustomCalendarEvent,
  deleteCalendarEvent,
  fetchAllCalendars,
  fetchEventsInRange,
  updateCalendarEvent,
} from './services/googleCalendar';
import {
  createGoogleTask,
  createGoogleTaskList,
  deleteGoogleTask,
  fetchAllProjectFolders,
  moveGoogleTask,
  moveGoogleTaskAcrossLists,
  renameGoogleTaskList,
  TasksApiError,
  updateGoogleTask,
} from './services/googleTasks';
import {
  AppTab,
  CalendarViewMode,
  CountdownAccent,
  EisenhowerQuadrant,
  EventCountdown,
  FocusItem,
  FolderGroup,
  GoogleCalendarItem,
  Habit,
  KanbanStage,
  PomodoroPhase,
  PomodoroSettings,
  PriorityLevel,
  ProjectFolder,
  ProjectTask,
  SessionRecord,
  SidebarFilter,
  StatusBanner,
  TaskWorkspaceView,
  ThemeMode,
  TimerMode,
  UpcomingCalendarEvent,
} from './types';
import {
  addDaysToYmd,
  formatDueYmd,
  formatHabitScheduleLabel,
  formatHMS,
  formatHoursMinutesLong,
  formatManilaOffsetIso,
  formatTimeShort,
  generateId,
  getHabitDayStatus,
  getLocalTodayYmd,
  getManilaParts,
  isTodayLocal,
  makeManilaDate,
  playCompletionChime,
} from './utils/time';

const STORAGE_KEYS = {
  THEME: 'cadence.theme.v1',
  LOCAL_FOLDERS: 'cadence.localFolders.v2',
  FOLDER_GROUPS: 'cadence.folderGroups.v1',
  PROJECT_ORDER: 'cadence.projectOrder.v1',
  GROUPS_INITIALIZED: 'cadence.groupsInitialized.v1',
  TRASHED_TASKS: 'cadence.trashedTasks.v1',
  EXPANDED_FOLDERS: 'cadence.expandedFolders.v2',
  ACTIVE_FOCUS_ITEM: 'cadence.activeFocusItem.v2',
  SESSIONS: 'cadence.sessions.v1',
  CALENDAR_ID: 'cadence.selectedCalendarId.v1',
  HABITS_CALENDAR_ID: 'cadence.habitsCalendarId.v1',
  HIDDEN_CALENDARS: 'cadence.hiddenCalendarIds.v1',
  COUNTDOWNS: 'cadence.countdowns.v1',
  HABITS: 'cadence.habits.v1',
  HABITS_INITIALIZED: 'cadence.habitsInitialized.v1',
  POMODORO_SETTINGS: 'cadence.pomodoroSettings.v1',
  TIMER_MODE: 'cadence.timerMode.v1',
  COUNTDOWN_DURATION: 'cadence.countdownSeconds.v1',
  GOOGLE_TASK_META: 'cadence.googleTaskMeta.v1',
  AUTO_LOG_SESSIONS: 'cadence.autoLogSessions.v1',
  CACHED_GOOGLE_FOLDERS: 'cadence.cachedGoogleFolders.v1',
  CACHED_CALENDARS: 'cadence.cachedCalendars.v1',
  CACHED_CALENDAR_EVENTS: 'cadence.cachedCalendarEvents.v1',
  GOOGLE_SIGNED_OUT: 'cadence.googleSignedOut.v1',
  INITIALIZED: 'cadence.initialized.v2',
};

interface GoogleTaskLocalMeta {
  priority?: PriorityLevel;
  quadrant?: EisenhowerQuadrant;
  kanbanStage?: KanbanStage;
  tags?: string[];
}

const DEFAULT_TITLE = 'Cadence — Life OS, Focus Timer & Calendar';

const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartNext: false,
};

const STARTER_LOCAL_FOLDERS: ProjectFolder[] = [
  {
    id: 'local-default',
    title: 'Personal',
    source: 'local',
    tasks: [
      {
        id: 'local-task-1',
        listId: 'local-default',
        title: 'Deep work focus block',
        status: 'needsAction',
        priority: 'high',
        quadrant: 'q1',
        kanbanStage: 'todo',
        tags: ['focus'],
        source: 'local',
      },
      {
        id: 'local-task-2',
        listId: 'local-default',
        title: 'Review weekly priorities',
        status: 'needsAction',
        priority: 'medium',
        quadrant: 'q2',
        kanbanStage: 'in_progress',
        tags: ['planning'],
        source: 'local',
      },
    ],
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // ignore storage parse error
  }
  return fallback;
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function loadInitialLocalFolders(): ProjectFolder[] {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_FOLDERS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    if (!initialized) {
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      localStorage.setItem(STORAGE_KEYS.LOCAL_FOLDERS, JSON.stringify(STARTER_LOCAL_FOLDERS));
      return STARTER_LOCAL_FOLDERS;
    }
  } catch {
    // ignore
  }
  return [];
}

const STARTER_FOLDER_GROUPS: FolderGroup[] = [
  {
    id: 'group-personal',
    name: 'Life & Focus',
    accent: 'indigo',
    projectIds: ['local-default'],
  },
];

function loadInitialFolderGroups(): FolderGroup[] {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.GROUPS_INITIALIZED);
    const raw = localStorage.getItem(STORAGE_KEYS.FOLDER_GROUPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    if (!initialized) {
      localStorage.setItem(STORAGE_KEYS.GROUPS_INITIALIZED, 'true');
      localStorage.setItem(
        STORAGE_KEYS.FOLDER_GROUPS,
        JSON.stringify(STARTER_FOLDER_GROUPS),
      );
      return STARTER_FOLDER_GROUPS;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadInitialHabits(): Habit[] {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.HABITS_INITIALIZED);
    const raw = localStorage.getItem(STORAGE_KEYS.HABITS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    if (!initialized) {
      const now = formatManilaOffsetIso(new Date());
      const starters: Habit[] = [
        {
          id: 'habit-deep-work',
          title: 'Deep Study / Focus',
          accent: 'indigo',
          frequency: 'daily',
          habitType: 'measurable',
          targetValue: 120,
          unit: 'mins',
          createdAt: now,
          completions: {},
        },
        {
          id: 'habit-sleep',
          title: 'Sleep',
          accent: 'blue',
          frequency: 'daily',
          habitType: 'measurable',
          targetValue: 8,
          unit: 'hours',
          createdAt: now,
          completions: {},
        },
        {
          id: 'habit-exercise',
          title: 'Workout / Walk',
          accent: 'emerald',
          frequency: 'daily',
          habitType: 'boolean',
          createdAt: now,
          completions: {},
        },
      ];
      localStorage.setItem(STORAGE_KEYS.HABITS_INITIALIZED, 'true');
      localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(starters));
      return starters;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadActiveFocusItem(localFolders: ProjectFolder[]): FocusItem | null {
  const saved = loadJson<FocusItem | null>(STORAGE_KEYS.ACTIVE_FOCUS_ITEM, null);
  if (saved && saved.title) return saved;
  const firstTask = localFolders[0]?.tasks[0];
  if (firstTask) {
    return {
      id: `${firstTask.source}:${firstTask.id}`,
      title: firstTask.title,
      projectLabel: localFolders[0].title,
      source: 'custom-task',
      priority: firstTask.priority,
    };
  }
  return null;
}

export default function App() {
  // Theme (dark-first #121212 default)
  const [theme, setTheme] = useState<ThemeMode>(() => loadInitialTheme());

  // Life OS + TickTick Navigation Shell
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [sidebarFilter, setSidebarFilter] = useState<SidebarFilter>({ type: 'all' });
  const [taskViewMode, setTaskViewMode] = useState<TaskWorkspaceView>('list');
  const [habitSubView, setHabitSubView] = useState<'all' | 'board' | 'matrix'>('all');

  // Top Header Global Search & + New Menu
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  // Folders -> Projects -> Tasks & Subtasks + Trash
  const [folderGroups, setFolderGroups] = useState<FolderGroup[]>(() =>
    loadInitialFolderGroups(),
  );
  const [projectOrder, setProjectOrder] = useState<string[]>(() =>
    loadJson(STORAGE_KEYS.PROJECT_ORDER, []),
  );
  const [localFolders, setLocalFolders] = useState<ProjectFolder[]>(() =>
    loadInitialLocalFolders(),
  );
  const [googleFolders, setGoogleFolders] = useState<ProjectFolder[]>(() =>
    loadJson(STORAGE_KEYS.CACHED_GOOGLE_FOLDERS, []),
  );
  const [trashedTasks, setTrashedTasks] = useState<ProjectTask[]>(() =>
    loadJson(STORAGE_KEYS.TRASHED_TASKS, []),
  );
  const [showEmptyTrashConfirm, setShowEmptyTrashConfirm] = useState(false);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Record<string, boolean>>(() =>
    loadJson(STORAGE_KEYS.EXPANDED_FOLDERS, {}),
  );
  const [activeFocusItem, setActiveFocusItem] = useState<FocusItem | null>(() =>
    loadActiveFocusItem(loadInitialLocalFolders()),
  );

  // Google Tasks sync state
  const [isSyncingTasks, setIsSyncingTasks] = useState(false);
  const [lastTasksSync, setLastTasksSync] = useState<string | null>(null);
  const [tasksSyncError, setTasksSyncError] = useState<string | null>(null);

  // Event Countdowns & Habits
  const [countdowns, setCountdowns] = useState<EventCountdown[]>(() =>
    loadJson(STORAGE_KEYS.COUNTDOWNS, []),
  );
  const [habits, setHabits] = useState<Habit[]>(() => loadInitialHabits());
  const [isSyncingHabits, setIsSyncingHabits] = useState(false);
  const [pendingHabitSyncPrompt, setPendingHabitSyncPrompt] =
    useState<PendingHabitSyncPrompt | null>(null);

  // Google Calendars & Events
  const [calendars, setCalendars] = useState<GoogleCalendarItem[]>(() =>
    loadJson(STORAGE_KEYS.CACHED_CALENDARS, []),
  );
  const [hiddenCalendarIds, setHiddenCalendarIds] = useState<Record<string, boolean>>(() =>
    loadJson(STORAGE_KEYS.HIDDEN_CALENDARS, {}),
  );
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CALENDAR_ID) || 'primary';
    } catch {
      return 'primary';
    }
  });
  const [habitsCalendarId, setHabitsCalendarId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.HABITS_CALENDAR_ID) || 'none';
    } catch {
      return 'none';
    }
  });
  const [calendarEvents, setCalendarEvents] = useState<UpcomingCalendarEvent[]>(() =>
    loadJson(STORAGE_KEYS.CACHED_CALENDAR_EVENTS, []),
  );
  const [calendarViewMode, setCalendarViewMode] = useState<CalendarViewMode>('month');
  const [calendarAnchorDate, setCalendarAnchorDate] = useState<Date>(() => new Date());
  const [isLoadingCalendars, setIsLoadingCalendars] = useState(false);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [calendarLoadError, setCalendarLoadError] = useState<string | null>(null);

  // Calendar Event Editor / Slot Creation modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingCalendarEvent, setEditingCalendarEvent] =
    useState<UpcomingCalendarEvent | null>(null);
  const [slotStartDate, setSlotStartDate] = useState<Date | null>(null);

  // Completed Sessions history & optional auto-log preference
  const [sessions, setSessions] = useState<SessionRecord[]>(() =>
    loadJson(STORAGE_KEYS.SESSIONS, []),
  );
  const [autoLogSessionsToCalendar, setAutoLogSessionsToCalendar] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.AUTO_LOG_SESSIONS) !== 'false';
    } catch {
      return true;
    }
  });
  const [googleTaskMeta, setGoogleTaskMeta] = useState<Record<string, GoogleTaskLocalMeta>>(() =>
    loadJson(STORAGE_KEYS.GOOGLE_TASK_META, {}),
  );

  // 3-Mode Focus Timer State
  const [focusBarVisible, setFocusBarVisible] = useState(false);
  const [focusBarMinimized, setFocusBarMinimized] = useState(false);
  const [timerMode, setTimerMode] = useState<TimerMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TIMER_MODE);
      if (saved === 'pomodoro' || saved === 'stopwatch' || saved === 'countdown') return saved;
    } catch {
      // ignore
    }
    return 'pomodoro';
  });
  const [pomodoroSettings, setPomodoroSettings] = useState<PomodoroSettings>(() =>
    loadJson(STORAGE_KEYS.POMODORO_SETTINGS, DEFAULT_POMODORO_SETTINGS),
  );
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('focus');
  const [pomodoroCycle, setPomodoroCycle] = useState(1);
  const [countdownTargetSeconds, setCountdownTargetSeconds] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(STORAGE_KEYS.COUNTDOWN_DURATION));
      return Number.isFinite(raw) && raw >= 10 ? raw : 25 * 60;
    } catch {
      return 25 * 60;
    }
  });

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const accumulatedMsRef = useRef(0);
  const segmentStartMsRef = useRef<number | null>(null);
  const completionHandledRef = useRef(false);
  const [isSavingSession, setIsSavingSession] = useState(false);

  // Pending switch confirmation
  const [pendingSwitchItem, setPendingSwitchItem] = useState<FocusItem | null>(null);

  // Google Auth & Connectivity
  const [user, setUser] = useState<User | null>(null);
  const [hasValidToken, setHasValidToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [statusBanner, setStatusBanner] = useState<StatusBanner | null>(null);
  const [syncingSessionId, setSyncingSessionId] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);

  // Dedicated Documents/Cadence folder & IndexedDB offline workspace storage
  const [localFolderState, setLocalFolderState] = useState<LocalFolderStateInfo>(() => ({
    isSupported: isDirectoryPickerSupported(),
    status: isDirectoryPickerSupported() ? 'disconnected' : 'unsupported',
    folderLabel: null,
    lastSyncedAt: null,
  }));
  const [isLocalFolderBusy, setIsLocalFolderBusy] = useState(false);
  const [localFolderMessage, setLocalFolderMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist local state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_FOLDERS, JSON.stringify(localFolders));
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
    } catch {
      // ignore
    }
  }, [localFolders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.FOLDER_GROUPS, JSON.stringify(folderGroups));
      localStorage.setItem(STORAGE_KEYS.GROUPS_INITIALIZED, 'true');
    } catch {
      // ignore
    }
  }, [folderGroups]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROJECT_ORDER, JSON.stringify(projectOrder));
    } catch {
      // ignore
    }
  }, [projectOrder]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRASHED_TASKS, JSON.stringify(trashedTasks));
    } catch {
      // ignore
    }
  }, [trashedTasks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HABITS, JSON.stringify(habits));
      localStorage.setItem(STORAGE_KEYS.HABITS_INITIALIZED, 'true');
    } catch {
      // ignore
    }
  }, [habits]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HABITS_CALENDAR_ID, habitsCalendarId);
    } catch {
      // ignore
    }
  }, [habitsCalendarId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.EXPANDED_FOLDERS, JSON.stringify(expandedFolderIds));
    } catch {
      // ignore
    }
  }, [expandedFolderIds]);

  useEffect(() => {
    try {
      if (activeFocusItem) {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_FOCUS_ITEM, JSON.stringify(activeFocusItem));
      } else {
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_FOCUS_ITEM);
      }
    } catch {
      // ignore
    }
  }, [activeFocusItem]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    } catch {
      // ignore
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.AUTO_LOG_SESSIONS,
        autoLogSessionsToCalendar ? 'true' : 'false',
      );
    } catch {
      // ignore
    }
  }, [autoLogSessionsToCalendar]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.GOOGLE_TASK_META, JSON.stringify(googleTaskMeta));
    } catch {
      // ignore
    }
  }, [googleTaskMeta]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CALENDAR_ID, selectedCalendarId);
    } catch {
      // ignore
    }
  }, [selectedCalendarId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HIDDEN_CALENDARS, JSON.stringify(hiddenCalendarIds));
    } catch {
      // ignore
    }
  }, [hiddenCalendarIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COUNTDOWNS, JSON.stringify(countdowns));
    } catch {
      // ignore
    }
  }, [countdowns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.POMODORO_SETTINGS, JSON.stringify(pomodoroSettings));
    } catch {
      // ignore
    }
  }, [pomodoroSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TIMER_MODE, timerMode);
    } catch {
      // ignore
    }
  }, [timerMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.COUNTDOWN_DURATION, String(countdownTargetSeconds));
    } catch {
      // ignore
    }
  }, [countdownTargetSeconds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CACHED_GOOGLE_FOLDERS, JSON.stringify(googleFolders));
    } catch {
      // ignore
    }
  }, [googleFolders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CACHED_CALENDARS, JSON.stringify(calendars));
    } catch {
      // ignore
    }
  }, [calendars]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CACHED_CALENDAR_EVENTS, JSON.stringify(calendarEvents));
    } catch {
      // ignore
    }
  }, [calendarEvents]);

  // Network listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const workspaceSnapshot = useMemo<CadenceWorkspaceSnapshot>(
    () => ({
      version: 1,
      app: 'Cadence',
      exportedAt: new Date().toISOString(),
      theme,
      folderGroups,
      projectOrder,
      localFolders,
      cachedGoogleFolders: googleFolders,
      trashedTasks,
      expandedFolderIds,
      habits,
      countdowns,
      sessions,
      pomodoroSettings,
      timerMode,
      countdownTargetSeconds,
      autoLogSessionsToCalendar,
      selectedCalendarId,
      habitsCalendarId,
      hiddenCalendarIds,
      googleTaskMeta,
    }),
    [
      theme,
      folderGroups,
      projectOrder,
      localFolders,
      googleFolders,
      trashedTasks,
      expandedFolderIds,
      habits,
      countdowns,
      sessions,
      pomodoroSettings,
      timerMode,
      countdownTargetSeconds,
      autoLogSessionsToCalendar,
      selectedCalendarId,
      habitsCalendarId,
      hiddenCalendarIds,
      googleTaskMeta,
    ],
  );

  const applyWorkspaceSnapshot = useCallback((snapshot: CadenceWorkspaceSnapshot) => {
    if (snapshot.theme === 'light' || snapshot.theme === 'dark') {
      setTheme(snapshot.theme);
    }
    if (Array.isArray(snapshot.folderGroups)) setFolderGroups(snapshot.folderGroups);
    if (Array.isArray(snapshot.projectOrder)) setProjectOrder(snapshot.projectOrder);
    if (Array.isArray(snapshot.localFolders)) setLocalFolders(snapshot.localFolders);
    if (Array.isArray(snapshot.cachedGoogleFolders)) setGoogleFolders(snapshot.cachedGoogleFolders);
    if (Array.isArray(snapshot.trashedTasks)) setTrashedTasks(snapshot.trashedTasks);
    if (snapshot.expandedFolderIds) setExpandedFolderIds(snapshot.expandedFolderIds);
    if (Array.isArray(snapshot.habits)) setHabits(snapshot.habits);
    if (Array.isArray(snapshot.countdowns)) setCountdowns(snapshot.countdowns);
    if (Array.isArray(snapshot.sessions)) setSessions(snapshot.sessions);
    if (snapshot.pomodoroSettings) setPomodoroSettings(snapshot.pomodoroSettings);
    if (
      snapshot.timerMode === 'pomodoro' ||
      snapshot.timerMode === 'stopwatch' ||
      snapshot.timerMode === 'countdown'
    ) {
      setTimerMode(snapshot.timerMode);
    }
    if (
      typeof snapshot.countdownTargetSeconds === 'number' &&
      snapshot.countdownTargetSeconds >= 10
    ) {
      setCountdownTargetSeconds(snapshot.countdownTargetSeconds);
    }
    if (typeof snapshot.autoLogSessionsToCalendar === 'boolean') {
      setAutoLogSessionsToCalendar(snapshot.autoLogSessionsToCalendar);
    }
    if (typeof snapshot.selectedCalendarId === 'string') {
      setSelectedCalendarId(snapshot.selectedCalendarId);
    }
    if (typeof snapshot.habitsCalendarId === 'string') {
      setHabitsCalendarId(snapshot.habitsCalendarId);
    }
    if (snapshot.hiddenCalendarIds) setHiddenCalendarIds(snapshot.hiddenCalendarIds);
    if (snapshot.googleTaskMeta) setGoogleTaskMeta(snapshot.googleTaskMeta);
  }, []);

  // Load saved Documents/Cadence folder handle and hydrate from IndexedDB if needed
  useEffect(() => {
    let active = true;
    getSavedLocalFolderState().then((info) => {
      if (active) setLocalFolderState(info);
    });

    (async () => {
      try {
        const hasLocalData = Boolean(localStorage.getItem(STORAGE_KEYS.LOCAL_FOLDERS));
        if (!hasLocalData) {
          const cached = await loadOfflineWorkspaceSnapshot();
          if (cached && active) {
            applyWorkspaceSnapshot(cached);
          }
        }
      } catch {
        // ignore
      }
    })();

    return () => {
      active = false;
    };
  }, [applyWorkspaceSnapshot]);

  // Debounced auto-sync to IndexedDB + linked Documents/Cadence folder
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      await saveOfflineWorkspaceSnapshot(workspaceSnapshot);
      if (localFolderState.status === 'connected') {
        try {
          const nextState = await syncSnapshotToLocalFolder(workspaceSnapshot, false);
          setLocalFolderState(nextState);
        } catch {
          // handle silently until explicit manual sync
        }
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [workspaceSnapshot, localFolderState.status]);

  const updateGoogleTaskMeta = useCallback(
    (taskId: string, patch: Partial<GoogleTaskLocalMeta>) => {
      setGoogleTaskMeta((prev) => ({
        ...prev,
        [taskId]: {
          ...prev[taskId],
          ...patch,
        },
      }));
    },
    [],
  );

  // Derived collections (merge in-app Google Task metadata stored locally without polluting Google Tasks)
  const combinedFolders = useMemo(() => {
    const mergedGoogle = googleFolders.map((folder) => ({
      ...folder,
      tasks: folder.tasks.map((t) => {
        const meta = googleTaskMeta[t.id];
        if (!meta) return t;
        return {
          ...t,
          priority: meta.priority ?? t.priority,
          quadrant: meta.quadrant ?? t.quadrant,
          kanbanStage:
            t.status === 'completed'
              ? 'done'
              : meta.kanbanStage === 'done'
                ? 'todo'
                : meta.kanbanStage ?? t.kanbanStage,
          tags: meta.tags ?? t.tags,
        };
      }),
    }));

    const showCachedGoogle = hasValidToken || (!isOnline && mergedGoogle.length > 0);
    const baseList = !showCachedGoogle
      ? localFolders
      : [
          ...mergedGoogle,
          ...localFolders.filter((f) => f.tasks.length > 0 || f.id !== 'local-default'),
        ];

    if (projectOrder.length === 0) return baseList;
    const rank = new Map(projectOrder.map((id, idx) => [id, idx]));
    return [...baseList].sort((a, b) => {
      const ra = rank.get(a.id);
      const rb = rank.get(b.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [hasValidToken, isOnline, googleFolders, localFolders, googleTaskMeta, projectOrder]);

  const writableCalendars = useMemo(
    () => calendars.filter((c) => c.accessRole === 'owner' || c.accessRole === 'writer'),
    [calendars],
  );

  const targetCalendar = useMemo(() => {
    const match = writableCalendars.find((c) => c.id === selectedCalendarId);
    if (match) return match;
    if (selectedCalendarId === 'primary') {
      return writableCalendars.find((c) => c.primary) ?? null;
    }
    return null;
  }, [writableCalendars, selectedCalendarId]);

  const targetCalendarLabel = targetCalendar?.summary || 'Primary calendar';

  const habitsCalendarLabel = useMemo(() => {
    if (habitsCalendarId === 'none') return null;
    const match = writableCalendars.find((c) => c.id === habitsCalendarId);
    return match?.summary || null;
  }, [habitsCalendarId, writableCalendars]);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setHasValidToken(false);
    setCalendarLoadError('Session expired. Please sign in with Google again.');
    setTasksSyncError('Google sign-in expired. Reconnect to sync Google Tasks.');
  }, []);

  // Pull Google Tasks
  const syncGoogleTasks = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || (await getAccessToken());
      if (!token || !navigator.onLine) return;

      setIsSyncingTasks(true);
      setTasksSyncError(null);
      try {
        const fetched = await fetchAllProjectFolders(token);
        setGoogleFolders(fetched);
        setLastTasksSync(formatTimeShort(new Date()));

        setActiveFocusItem((prev) => {
          if (prev && prev.source !== 'custom-task') return prev;
          for (const folder of fetched) {
            const firstOpen = folder.tasks.find((t) => t.status === 'needsAction');
            if (firstOpen) {
              return {
                id: `${firstOpen.source}:${firstOpen.id}`,
                title: firstOpen.title,
                projectLabel: folder.title,
                source: firstOpen.parentId ? 'google-subtask' : 'google-task',
                priority: firstOpen.priority,
                googleTaskListId: folder.id,
                googleTaskId: firstOpen.id,
              };
            }
          }
          return prev;
        });
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Unable to sync Google Tasks.',
          );
        }
      } finally {
        setIsSyncingTasks(false);
      }
    },
    [handleAuthExpired],
  );

  // Compute fetch range for calendar events
  const getFetchWindowForView = useCallback(() => {
    const now = new Date();
    const anchor = calendarAnchorDate;
    if (activeTab === 'calendar' && calendarViewMode === 'year') {
      const y = getManilaParts(anchor).year;
      return {
        min: formatManilaOffsetIso(makeManilaDate(y, 1, 1, 0, 0, 0)),
        max: formatManilaOffsetIso(makeManilaDate(y, 12, 31, 23, 59, 59)),
      };
    }
    const minDate = new Date(
      Math.min(now.getTime(), anchor.getTime()) - 14 * 24 * 60 * 60 * 1000,
    );
    const maxDate = new Date(
      Math.max(now.getTime(), anchor.getTime()) + 45 * 24 * 60 * 60 * 1000,
    );
    return {
      min: formatManilaOffsetIso(minDate),
      max: formatManilaOffsetIso(maxDate),
    };
  }, [activeTab, calendarAnchorDate, calendarViewMode]);

  const loadCalendarsAndEvents = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || (await getAccessToken());
      if (!token || !navigator.onLine) return;

      setIsLoadingCalendars(true);
      setIsLoadingEvents(true);
      setCalendarLoadError(null);
      try {
        const list = await fetchAllCalendars(token);
        setCalendars(list);

        const writable = list.filter(
          (c) => c.accessRole === 'owner' || c.accessRole === 'writer',
        );
        let chosenId = selectedCalendarId;
        if (!writable.some((cal) => cal.id === chosenId)) {
          const timeTrackedCal = writable.find((cal) =>
            cal.summary.toLowerCase().includes('time tracked'),
          );
          if (timeTrackedCal) {
            chosenId = timeTrackedCal.id;
          } else {
            const primaryCal = writable.find((cal) => cal.primary);
            chosenId = primaryCal?.id || writable[0]?.id || 'primary';
          }
          setSelectedCalendarId(chosenId);
        }

        const win = getFetchWindowForView();
        const events = await fetchEventsInRange(token, list, win.min, win.max);
        setCalendarEvents(events);
      } catch (err) {
        if (err instanceof CalendarApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setCalendarLoadError(
            err instanceof Error ? err.message : 'Unable to load Google Calendars.',
          );
        }
      } finally {
        setIsLoadingCalendars(false);
        setIsLoadingEvents(false);
      }
    },
    [getFetchWindowForView, handleAuthExpired, selectedCalendarId],
  );

  const refreshEventsOnly = useCallback(async () => {
    const token = await getAccessToken();
    if (!token || !navigator.onLine || calendars.length === 0) return;
    setIsLoadingEvents(true);
    try {
      const win = getFetchWindowForView();
      const events = await fetchEventsInRange(token, calendars, win.min, win.max);
      setCalendarEvents(events);
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
      }
    } finally {
      setIsLoadingEvents(false);
    }
  }, [calendars, getFetchWindowForView, handleAuthExpired]);

  useEffect(() => {
    if (hasValidToken && calendars.length > 0) {
      refreshEventsOnly();
    }
  }, [
    hasValidToken,
    calendars.length,
    calendarViewMode,
    calendarAnchorDate,
    activeTab,
    refreshEventsOnly,
  ]);

  // Auth listener (preserves cached Google data during offline reloads)
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        try {
          localStorage.removeItem(STORAGE_KEYS.GOOGLE_SIGNED_OUT);
        } catch {
          // ignore
        }
        setUser(authedUser);
        setHasValidToken(true);
        loadCalendarsAndEvents(token);
        syncGoogleTasks(token);
      },
      (maybeUser) => {
        setUser(maybeUser);
        setHasValidToken(false);
        let explicitlySignedOut = false;
        try {
          explicitlySignedOut = localStorage.getItem(STORAGE_KEYS.GOOGLE_SIGNED_OUT) === 'true';
        } catch {
          // ignore
        }
        if (explicitlySignedOut || (!maybeUser && navigator.onLine)) {
          setCalendars([]);
          setGoogleFolders([]);
          setCalendarEvents([]);
        }
      },
    );
    return unsubscribe;
  }, [loadCalendarsAndEvents, syncGoogleTasks]);

  // Background two-way pull on focus & 45s interval
  useEffect(() => {
    if (!hasValidToken) return;
    const handleFocus = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        syncGoogleTasks();
        refreshEventsOnly();
      }
    };
    window.addEventListener('focus', handleFocus);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        syncGoogleTasks();
      }
    }, 45000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(intervalId);
    };
  }, [hasValidToken, refreshEventsOnly, syncGoogleTasks]);

  // Sync session to single Time Tracked calendar
  const syncSessionToCalendar = useCallback(
    async (session: SessionRecord, showBanner: boolean): Promise<boolean> => {
      if (!navigator.onLine) {
        if (showBanner) {
          setStatusBanner({
            type: 'warning',
            title: 'Offline — session saved locally',
            detail: `${session.taskTitle} (${formatHoursMinutesLong(session.durationSeconds)}).`,
          });
        }
        return false;
      }

      const token = await getAccessToken();
      if (!token) {
        const missingMessage = 'Missing or expired Google Calendar write permissions.';
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id ? { ...s, syncStatus: 'failed', syncError: missingMessage } : s,
          ),
        );
        if (showBanner) {
          setStatusBanner({
            type: 'error',
            title: 'Google Calendar permissions required',
            detail: missingMessage,
            requiresReconnect: true,
          });
        }
        return false;
      }

      const calId = selectedCalendarId || 'primary';
      const selectedCal = writableCalendars.find((c) => c.id === calId);
      const calName =
        selectedCal?.summary || (calId === 'primary' ? 'Primary calendar' : calId);

      try {
        const created = await createCalendarEvent(token, calId, session);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id
              ? {
                  ...s,
                  syncStatus: 'synced',
                  calendarId: calId,
                  calendarName: calName,
                  calendarEventId: created.eventId,
                  calendarEventLink: created.htmlLink,
                  syncError: undefined,
                }
              : s,
          ),
        );

        const optimisticEvent: UpcomingCalendarEvent = {
          id: created.eventId,
          calendarId: calId,
          calendarName: calName,
          calendarColor: selectedCal?.backgroundColor || '#3B82F6',
          summary: session.taskTitle,
          start: session.startTime,
          end: session.endTime,
          isAllDay: false,
          htmlLink: created.htmlLink,
        };
        setCalendarEvents((prev) =>
          [...prev, optimisticEvent].sort(
            (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
          ),
        );
        void refreshEventsOnly();

        if (showBanner) {
          setStatusBanner({
            type: 'success',
            title: `Logged to Google Calendar (${calName})`,
            detail: `${session.taskTitle} · ${formatTimeShort(session.startTime)} – ${formatTimeShort(
              session.endTime,
            )} (${formatHoursMinutesLong(session.durationSeconds)})`,
            linkUrl: created.htmlLink,
            linkLabel: 'View event',
          });
        }
        return true;
      } catch (err) {
        let errorMessage =
          err instanceof Error ? err.message : 'Unable to log event to Google Calendar.';
        if (err instanceof CalendarApiError && err.status === 401) {
          handleAuthExpired();
          errorMessage = 'Google sign-in expired or missing calendar permissions.';
        }
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id
              ? { ...s, syncStatus: 'failed', syncError: errorMessage }
              : s,
          ),
        );
        if (showBanner) {
          setStatusBanner({
            type: 'error',
            title: 'Failed to log to Google Calendar',
            detail: errorMessage,
            requiresReconnect: true,
          });
        }
        return false;
      }
    },
    [handleAuthExpired, refreshEventsOnly, selectedCalendarId, writableCalendars],
  );

  // Commit elapsed seconds as a tracked session
  const commitElapsedSession = useCallback(
    async (durationSeconds: number, modeUsed: TimerMode) => {
      if (!activeFocusItem || durationSeconds < 1) return;

      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - durationSeconds * 1000);

      const newSession: SessionRecord = {
        id: generateId(),
        taskId: activeFocusItem.id,
        taskTitle: activeFocusItem.title,
        category: activeFocusItem.projectLabel,
        source: activeFocusItem.source,
        timerMode: modeUsed,
        startTime: formatManilaOffsetIso(startDate),
        endTime: formatManilaOffsetIso(endDate),
        durationSeconds,
        syncStatus: 'pending',
      };

      setSessions((prev) => [newSession, ...prev]);

      const token = await getAccessToken();
      if (durationSeconds < 60 || !autoLogSessionsToCalendar) {
        setStatusBanner({
          type: 'info',
          title:
            durationSeconds < 60
              ? 'Session under 1 minute saved locally'
              : 'Session saved locally',
          detail: `${newSession.taskTitle} · ${formatTimeShort(
            newSession.startTime,
          )} – ${formatTimeShort(newSession.endTime)} (${formatHoursMinutesLong(
            newSession.durationSeconds,
          )}).`,
          actionLabel: token && navigator.onLine ? 'Log to Google Calendar' : undefined,
          actionSessionId: token && navigator.onLine ? newSession.id : undefined,
        });
        return;
      }

      if (!navigator.onLine) {
        setStatusBanner({
          type: 'warning',
          title: 'Offline — session saved locally',
          detail: `${newSession.taskTitle} · ${formatTimeShort(
            newSession.startTime,
          )} – ${formatTimeShort(newSession.endTime)} (${formatHoursMinutesLong(
            newSession.durationSeconds,
          )}).`,
        });
        return;
      }

      if (!token) {
        setStatusBanner({
          type: 'error',
          title: 'Google Calendar permissions required',
          detail: `${newSession.taskTitle} (${formatHoursMinutesLong(
            newSession.durationSeconds,
          )}) saved locally. Reconnect Google Calendar to log sessions automatically.`,
          requiresReconnect: true,
        });
        return;
      }

      setIsSavingSession(true);
      try {
        await syncSessionToCalendar(newSession, true);
      } finally {
        setIsSavingSession(false);
      }
    },
    [activeFocusItem, autoLogSessionsToCalendar, syncSessionToCalendar],
  );

  // Target seconds for Pomodoro / Countdown
  const currentPhaseTargetSeconds = useMemo(() => {
    if (timerMode === 'countdown') return countdownTargetSeconds;
    if (timerMode === 'pomodoro') {
      if (pomodoroPhase === 'focus') return pomodoroSettings.focusMinutes * 60;
      if (pomodoroPhase === 'shortBreak') return pomodoroSettings.shortBreakMinutes * 60;
      return pomodoroSettings.longBreakMinutes * 60;
    }
    return 0;
  }, [timerMode, countdownTargetSeconds, pomodoroPhase, pomodoroSettings]);

  const displaySeconds = useMemo(() => {
    if (timerMode === 'stopwatch') return elapsedSeconds;
    return Math.max(0, currentPhaseTargetSeconds - elapsedSeconds);
  }, [timerMode, elapsedSeconds, currentPhaseTargetSeconds]);

  // Handle natural completion of Countdown or Pomodoro phases
  const handleNaturalTargetReached = useCallback(async () => {
    if (completionHandledRef.current) return;
    completionHandledRef.current = true;

    playCompletionChime();
    setIsRunning(false);
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = null;
    setElapsedSeconds(0);
    document.title = DEFAULT_TITLE;

    if (timerMode === 'countdown') {
      await commitElapsedSession(countdownTargetSeconds, 'countdown');
      return;
    }

    if (timerMode === 'pomodoro') {
      if (pomodoroPhase === 'focus') {
        await commitElapsedSession(pomodoroSettings.focusMinutes * 60, 'pomodoro');
        const isLongBreak = pomodoroCycle >= pomodoroSettings.cyclesBeforeLongBreak;
        const nextPhase: PomodoroPhase = isLongBreak ? 'longBreak' : 'shortBreak';
        setPomodoroPhase(nextPhase);

        if (pomodoroSettings.autoStartNext) {
          completionHandledRef.current = false;
          segmentStartMsRef.current = Date.now();
          setIsRunning(true);
        }
      } else {
        const nextCycle = pomodoroPhase === 'longBreak' ? 1 : pomodoroCycle + 1;
        setPomodoroCycle(nextCycle);
        setPomodoroPhase('focus');
        setStatusBanner({
          type: 'info',
          title: 'Break complete',
          detail: `Ready for Focus Cycle ${nextCycle} of ${pomodoroSettings.cyclesBeforeLongBreak}.`,
        });

        if (pomodoroSettings.autoStartNext && activeFocusItem) {
          completionHandledRef.current = false;
          segmentStartMsRef.current = Date.now();
          setIsRunning(true);
        }
      }
    }
  }, [
    activeFocusItem,
    commitElapsedSession,
    countdownTargetSeconds,
    pomodoroCycle,
    pomodoroPhase,
    pomodoroSettings,
    timerMode,
  ]);

  // Timer tick loop
  useEffect(() => {
    if (!isRunning) {
      document.title = DEFAULT_TITLE;
      return;
    }

    completionHandledRef.current = false;

    const updateTick = () => {
      const currentSegment = segmentStartMsRef.current
        ? Date.now() - segmentStartMsRef.current
        : 0;
      const totalSeconds = Math.floor((accumulatedMsRef.current + currentSegment) / 1000);
      setElapsedSeconds(totalSeconds);

      const shown =
        timerMode === 'stopwatch'
          ? totalSeconds
          : Math.max(0, currentPhaseTargetSeconds - totalSeconds);
      const label =
        timerMode === 'pomodoro' && pomodoroPhase !== 'focus'
          ? pomodoroPhase === 'shortBreak'
            ? 'Short Break'
            : 'Long Break'
          : activeFocusItem?.title || 'Focus';
      document.title = `${formatHMS(shown)} · ${label}`;

      if (timerMode !== 'stopwatch' && totalSeconds >= currentPhaseTargetSeconds) {
        handleNaturalTargetReached();
      }
    };

    updateTick();
    const id = window.setInterval(updateTick, 250);
    return () => window.clearInterval(id);
  }, [
    isRunning,
    timerMode,
    currentPhaseTargetSeconds,
    pomodoroPhase,
    activeFocusItem,
    handleNaturalTargetReached,
  ]);

  useEffect(() => {
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, []);

  // Auth handlers
  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setCalendarLoadError(null);
    setTasksSyncError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasValidToken(true);
      await Promise.all([
        loadCalendarsAndEvents(result.accessToken),
        syncGoogleTasks(result.accessToken),
      ]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setStatusBanner({
        type: 'error',
        title: 'Could not connect Google account',
        detail: message,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleReconnectGoogle = async () => {
    setIsLoggingIn(true);
    setCalendarLoadError(null);
    setTasksSyncError(null);
    try {
      const result = await reconnectGoogleCalendar();
      setUser(result.user);
      setHasValidToken(true);
      await Promise.all([
        loadCalendarsAndEvents(result.accessToken),
        syncGoogleTasks(result.accessToken),
      ]);
      setStatusBanner({
        type: 'success',
        title: 'Google Calendar reconnected',
        detail: 'Full Google Calendar and Tasks permissions are now active.',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not reconnect Google Calendar.';
      setStatusBanner({
        type: 'error',
        title: 'Google Calendar reconnect failed',
        detail: message,
        requiresReconnect: true,
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      localStorage.setItem(STORAGE_KEYS.GOOGLE_SIGNED_OUT, 'true');
      localStorage.removeItem(STORAGE_KEYS.CACHED_GOOGLE_FOLDERS);
      localStorage.removeItem(STORAGE_KEYS.CACHED_CALENDARS);
      localStorage.removeItem(STORAGE_KEYS.CACHED_CALENDAR_EVENTS);
    } catch {
      // ignore
    }
    await logout();
    setUser(null);
    setHasValidToken(false);
    setCalendars([]);
    setGoogleFolders([]);
    setCalendarEvents([]);
    setCalendarLoadError(null);
    setTasksSyncError(null);
  };

  // Dedicated Documents/Cadence local folder handlers
  const handleConnectDocumentsFolder = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const next = await connectDocumentsAppFolder(workspaceSnapshot);
      setLocalFolderState(next);
      setLocalFolderMessage({
        type: 'success',
        text: `Linked ${next.folderLabel || 'Documents/Cadence'} and synced workspace files.`,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not link Documents/Cadence folder.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleSyncDocumentsFolderNow = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const next = await syncSnapshotToLocalFolder(workspaceSnapshot, true);
      setLocalFolderState(next);
      if (next.status === 'connected') {
        setLocalFolderMessage({
          type: 'success',
          text: `Synced workspace to ${next.folderLabel || 'Documents/Cadence'}.`,
        });
      } else {
        setLocalFolderMessage({
          type: 'error',
          text: 'Folder permission is still needed before syncing.',
        });
      }
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to write files to local folder.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleRestoreDocumentsFolder = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const restored = await restoreSnapshotFromLocalFolder();
      applyWorkspaceSnapshot(restored);
      await saveOfflineWorkspaceSnapshot(restored);
      setLocalFolderMessage({
        type: 'success',
        text: 'Workspace restored from Documents/Cadence/cadence-workspace.json.',
      });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not restore from Documents/Cadence.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleDisconnectDocumentsFolder = async () => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      await disconnectLocalFolder();
      const next = await getSavedLocalFolderState();
      setLocalFolderState(next);
      setLocalFolderMessage({
        type: 'success',
        text: 'Unlinked Documents/Cadence folder. Browser offline storage remains active.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  const handleExportBackupFile = () => {
    downloadWorkspaceBackup(workspaceSnapshot);
    setLocalFolderMessage({
      type: 'success',
      text: 'Downloaded Cadence workspace JSON backup.',
    });
  };

  const handleImportBackupFile = async (file: File) => {
    setIsLocalFolderBusy(true);
    setLocalFolderMessage(null);
    try {
      const parsed = await parseWorkspaceBackupFile(file);
      applyWorkspaceSnapshot(parsed);
      await saveOfflineWorkspaceSnapshot(parsed);
      if (localFolderState.status === 'connected') {
        const next = await syncSnapshotToLocalFolder(parsed, false);
        setLocalFolderState(next);
      }
      setLocalFolderMessage({
        type: 'success',
        text: `Imported workspace from ${file.name}.`,
      });
    } catch (err) {
      setLocalFolderMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to import backup file.',
      });
    } finally {
      setIsLocalFolderBusy(false);
    }
  };

  // Timer controls
  const handleStart = () => {
    const isBreak = timerMode === 'pomodoro' && pomodoroPhase !== 'focus';
    if ((!activeFocusItem && !isBreak) || isRunning) return;
    completionHandledRef.current = false;
    segmentStartMsRef.current = Date.now();
    setIsRunning(true);
    setStatusBanner(null);
  };

  const handlePause = () => {
    if (!isRunning) return;
    if (segmentStartMsRef.current) {
      accumulatedMsRef.current += Date.now() - segmentStartMsRef.current;
      segmentStartMsRef.current = null;
    }
    setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
    setIsRunning(false);
    document.title = DEFAULT_TITLE;
  };

  const handleDiscard = () => {
    setIsRunning(false);
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = null;
    setElapsedSeconds(0);
    completionHandledRef.current = false;
    document.title = DEFAULT_TITLE;
  };

  const handleStop = useCallback(async () => {
    if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') {
      handleDiscard();
      return;
    }
    const currentSegment =
      isRunning && segmentStartMsRef.current ? Date.now() - segmentStartMsRef.current : 0;
    const totalMs = accumulatedMsRef.current + currentSegment;
    const durationSeconds = Math.max(1, Math.round(totalMs / 1000));

    handleDiscard();
    await commitElapsedSession(durationSeconds, timerMode);
  }, [commitElapsedSession, isRunning, pomodoroPhase, timerMode]);

  const handleSkipPomodoroPhase = () => {
    handleDiscard();
    if (pomodoroPhase === 'focus') {
      const isLong = pomodoroCycle >= pomodoroSettings.cyclesBeforeLongBreak;
      setPomodoroPhase(isLong ? 'longBreak' : 'shortBreak');
    } else {
      const nextCycle = pomodoroPhase === 'longBreak' ? 1 : pomodoroCycle + 1;
      setPomodoroCycle(nextCycle);
      setPomodoroPhase('focus');
    }
  };

  const handleChangeTimerMode = (nextMode: TimerMode) => {
    if (nextMode === timerMode) return;
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = isRunning ? Date.now() : null;
    completionHandledRef.current = false;
    setElapsedSeconds(0);
    setTimerMode(nextMode);
    if (nextMode === 'pomodoro') {
      setPomodoroPhase('focus');
    }
  };

  // Focus item switching
  const handleSelectOrStartFocusItem = (item: FocusItem, autoStart = false) => {
    setFocusBarVisible(true);
    if (autoStart && (isRunning || elapsedSeconds > 0)) {
      setPendingSwitchItem(item);
      return;
    }
    setActiveFocusItem(item);
    if (autoStart) {
      if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') {
        setPomodoroPhase('focus');
      }
      accumulatedMsRef.current = 0;
      segmentStartMsRef.current = Date.now();
      completionHandledRef.current = false;
      setElapsedSeconds(0);
      setIsRunning(true);
      setStatusBanner(null);
    }
  };

  const handleConfirmSaveAndSwitch = async () => {
    const nextItem = pendingSwitchItem;
    if (!nextItem) return;
    await handleStop();
    setPendingSwitchItem(null);
    if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') {
      setPomodoroPhase('focus');
    }
    setActiveFocusItem(nextItem);
    setFocusBarVisible(true);
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = Date.now();
    completionHandledRef.current = false;
    setElapsedSeconds(0);
    setIsRunning(true);
  };

  const handleConfirmDiscardAndSwitch = () => {
    const nextItem = pendingSwitchItem;
    setPendingSwitchItem(null);
    if (!nextItem) return;
    handleDiscard();
    if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') {
      setPomodoroPhase('focus');
    }
    setActiveFocusItem(nextItem);
    setFocusBarVisible(true);
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = Date.now();
    completionHandledRef.current = false;
    setElapsedSeconds(0);
    setIsRunning(true);
    setStatusBanner(null);
  };

  // FolderGroups, Projects & Two-Way Task CRUD
  const handleToggleFolder = (folderId: string) => {
    setExpandedFolderIds((prev) => ({
      ...prev,
      [folderId]: !(prev[folderId] ?? true),
    }));
  };

  const handleCreateFolderGroup = (name: string, accent: CountdownAccent) => {
    const created: FolderGroup = {
      id: `group-${generateId()}`,
      name,
      accent,
      projectIds: [],
    };
    setFolderGroups((prev) => [...prev, created]);
  };

  const handleRenameFolderGroup = (groupId: string, newName: string) => {
    setFolderGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, name: newName } : g)),
    );
  };

  const handleDeleteFolderGroup = (groupId: string) => {
    setFolderGroups((prev) => prev.filter((g) => g.id !== groupId));
    if (sidebarFilter.type === 'folderGroup' && sidebarFilter.groupId === groupId) {
      setSidebarFilter({ type: 'all' });
    }
  };

  const handleMoveProjectToGroup = (projectId: string, targetGroupId: string | null) => {
    setFolderGroups((prev) =>
      prev.map((g) => {
        const filtered = g.projectIds.filter((id) => id !== projectId);
        if (targetGroupId && g.id === targetGroupId) {
          return { ...g, projectIds: [...filtered, projectId] };
        }
        return { ...g, projectIds: filtered };
      }),
    );
  };

  const handleReorderFolderGroup = (draggedGroupId: string, targetGroupId: string) => {
    if (draggedGroupId === targetGroupId) return;
    setFolderGroups((prev) => {
      const fromIdx = prev.findIndex((g) => g.id === draggedGroupId);
      const toIdx = prev.findIndex((g) => g.id === targetGroupId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleMoveProjectToPosition = (
    projectId: string,
    targetGroupId: string | null,
    targetProjectId?: string,
  ) => {
    setFolderGroups((prev) =>
      prev.map((g) => {
        const filtered = g.projectIds.filter((id) => id !== projectId);
        if (targetGroupId && g.id === targetGroupId) {
          if (targetProjectId && filtered.includes(targetProjectId)) {
            const insertIdx = filtered.indexOf(targetProjectId);
            const nextIds = [...filtered];
            nextIds.splice(insertIdx, 0, projectId);
            return { ...g, projectIds: nextIds };
          }
          return { ...g, projectIds: [...filtered, projectId] };
        }
        return { ...g, projectIds: filtered };
      }),
    );

    if (targetProjectId && targetProjectId !== projectId) {
      setProjectOrder((prev) => {
        const currentIds = combinedFolders.map((f) => f.id);
        const merged = [
          ...prev.filter((id) => currentIds.includes(id)),
          ...currentIds.filter((id) => !prev.includes(id)),
        ];
        const withoutMoved = merged.filter((id) => id !== projectId);
        const targetIdx = withoutMoved.indexOf(targetProjectId);
        if (targetIdx === -1) {
          return [...withoutMoved, projectId];
        }
        withoutMoved.splice(targetIdx, 0, projectId);
        return withoutMoved;
      });
    }
  };

  const handleCreateProject = async (title: string, targetGroupId?: string) => {
    const token = await getAccessToken();
    if (token && navigator.onLine) {
      try {
        const created = await createGoogleTaskList(token, title);
        setGoogleFolders((prev) => [...prev, created]);
        setExpandedFolderIds((prev) => ({ ...prev, [created.id]: true }));
        if (targetGroupId) {
          handleMoveProjectToGroup(created.id, targetGroupId);
        }
        return;
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Could not create Google Tasks list.',
          );
          return;
        }
      }
    }

    const localCreated: ProjectFolder = {
      id: `local-${generateId()}`,
      title,
      source: 'local',
      tasks: [],
    };
    setLocalFolders((prev) => [...prev, localCreated]);
    setExpandedFolderIds((prev) => ({ ...prev, [localCreated.id]: true }));
    if (targetGroupId) {
      handleMoveProjectToGroup(localCreated.id, targetGroupId);
    }
  };

  const handleRenameProject = async (projectId: string, newTitle: string) => {
    const isGoogle = googleFolders.some((f) => f.id === projectId);
    if (isGoogle) {
      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Sign in and connect to rename Google Tasks projects.');
        return;
      }
      try {
        await renameGoogleTaskList(token, projectId, newTitle);
        setGoogleFolders((prev) =>
          prev.map((f) => (f.id === projectId ? { ...f, title: newTitle } : f)),
        );
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Could not rename project.',
          );
        }
      }
      return;
    }

    setLocalFolders((prev) =>
      prev.map((f) => (f.id === projectId ? { ...f, title: newTitle } : f)),
    );
  };

  const handleAddTask = async (
    folderId: string,
    input: {
      title: string;
      priority: PriorityLevel;
      due?: string;
      parentId?: string;
      tags?: string[];
    },
  ) => {
    const isGoogleFolder = googleFolders.some((f) => f.id === folderId);
    const token = await getAccessToken();

    if (isGoogleFolder && token && navigator.onLine) {
      try {
        const created = await createGoogleTask(token, folderId, {
          title: input.title,
          due: input.due,
          parentId: input.parentId,
        });
        updateGoogleTaskMeta(created.id, {
          priority: input.priority,
          kanbanStage: 'todo',
          tags: input.tags,
        });
        setGoogleFolders((prev) =>
          prev.map((f) =>
            f.id === folderId ? { ...f, tasks: [created, ...f.tasks] } : f,
          ),
        );
        syncGoogleTasks(token);
        return;
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Could not save task to Google Tasks.',
          );
          return;
        }
      }
    }

    const newLocalTask: ProjectTask = {
      id: `local-${generateId()}`,
      listId: folderId,
      title: input.title,
      due: input.due,
      status: 'needsAction',
      parentId: input.parentId,
      priority: input.priority,
      kanbanStage: 'todo',
      tags: input.tags,
      source: 'local',
    };

    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === folderId ? { ...f, tasks: [newLocalTask, ...f.tasks] } : f,
      ),
    );
  };

  const handleToggleComplete = async (task: ProjectTask) => {
    const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
    const nextStage: KanbanStage =
      nextStatus === 'completed'
        ? 'done'
        : task.kanbanStage === 'done'
          ? 'todo'
          : task.kanbanStage || 'todo';
    const nextCompletedAt =
      nextStatus === 'completed' ? formatManilaOffsetIso(new Date()) : undefined;

    if (task.source === 'google') {
      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Sign in and connect to update Google Tasks.');
        return;
      }

      updateGoogleTaskMeta(task.id, { kanbanStage: nextStage });
      setGoogleFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? {
                ...f,
                tasks: f.tasks.map((t) =>
                  t.id === task.id
                    ? {
                        ...t,
                        status: nextStatus,
                        kanbanStage: nextStage,
                        completedAt: nextCompletedAt,
                      }
                    : t,
                ),
              }
            : f,
        ),
      );

      try {
        await updateGoogleTask(token, task.listId, task.id, {
          status: nextStatus,
        });
      } catch (err) {
        setGoogleFolders((prev) =>
          prev.map((f) =>
            f.id === task.listId
              ? {
                  ...f,
                  tasks: f.tasks.map((t) => (t.id === task.id ? task : t)),
                }
              : f,
          ),
        );
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Failed to update task status.',
          );
        }
      }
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
                      status: nextStatus,
                      kanbanStage: nextStage,
                      completedAt: nextCompletedAt,
                    }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  const handleUpdateTask = async (
    task: ProjectTask,
    updates: {
      title: string;
      priority: PriorityLevel;
      due?: string;
      notes?: string;
      tags?: string[];
      quadrant?: EisenhowerQuadrant;
      kanbanStage?: KanbanStage;
      targetListId?: string;
    },
  ) => {
    const nextTags = updates.tags !== undefined ? updates.tags : task.tags;
    const nextQuad = updates.quadrant !== undefined ? updates.quadrant : task.quadrant;
    const nextStage = updates.kanbanStage !== undefined ? updates.kanbanStage : task.kanbanStage;

    const isMovingFolder =
      Boolean(updates.targetListId) && updates.targetListId !== task.listId && !task.parentId;

    if (task.source === 'google') {
      updateGoogleTaskMeta(task.id, {
        priority: updates.priority,
        quadrant: nextQuad,
        kanbanStage: nextStage,
        tags: nextTags,
      });

      const patch: {
        title?: string;
        notes?: string | null;
        due?: string | null;
      } = {};
      if (updates.title !== task.title) {
        patch.title = updates.title;
      }
      const nextNotes = updates.notes !== undefined ? updates.notes : task.notes;
      if ((nextNotes || '') !== (task.notes || '')) {
        patch.notes = nextNotes ?? '';
      }
      if ((updates.due || '') !== (task.due || '')) {
        patch.due = updates.due || null;
      }

      if (!isMovingFolder && Object.keys(patch).length === 0) {
        setActiveFocusItem((prev) =>
          prev && prev.googleTaskId === task.id
            ? { ...prev, title: updates.title, priority: updates.priority }
            : prev,
        );
        return;
      }

      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Connect to Google to edit tasks in Google Tasks.');
        return;
      }

      try {
        if (isMovingFolder && updates.targetListId) {
          const sourceFolder = googleFolders.find((f) => f.id === task.listId);
          const subtasks = sourceFolder
            ? sourceFolder.tasks.filter((t) => t.parentId === task.id)
            : [];
          const createdParent = await moveGoogleTaskAcrossLists(
            token,
            task.listId,
            updates.targetListId,
            task,
            subtasks,
            {
              title: updates.title,
              due: updates.due,
              notes: updates.notes,
            },
          );
          updateGoogleTaskMeta(createdParent.id, {
            priority: updates.priority,
            quadrant: nextQuad,
            kanbanStage: nextStage,
            tags: nextTags,
          });
          await syncGoogleTasks(token);
          return;
        }

        const updated = await updateGoogleTask(token, task.listId, task.id, patch);
        setGoogleFolders((prev) =>
          prev.map((f) =>
            f.id === task.listId
              ? { ...f, tasks: f.tasks.map((t) => (t.id === task.id ? updated : t)) }
              : f,
          ),
        );
        setActiveFocusItem((prev) =>
          prev && prev.googleTaskId === task.id
            ? { ...prev, title: updated.title, priority: updates.priority }
            : prev,
        );
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Unable to save edits to Google Tasks.',
          );
        }
      }
      return;
    }

    if (isMovingFolder && updates.targetListId) {
      const destId = updates.targetListId;
      const sourceFolder = localFolders.find((f) => f.id === task.listId);
      const subtasks = sourceFolder
        ? sourceFolder.tasks.filter((t) => t.parentId === task.id)
        : [];
      const movedParent: ProjectTask = {
        ...task,
        listId: destId,
        title: updates.title,
        priority: updates.priority,
        due: updates.due,
        notes: updates.notes,
        quadrant: nextQuad,
        kanbanStage: nextStage,
        tags: nextTags,
      };
      const movedSubs = subtasks.map((s) => ({ ...s, listId: destId }));

      setLocalFolders((prev) =>
        prev.map((f) => {
          if (f.id === task.listId) {
            return {
              ...f,
              tasks: f.tasks.filter((t) => t.id !== task.id && t.parentId !== task.id),
            };
          }
          if (f.id === destId) {
            return { ...f, tasks: [movedParent, ...movedSubs, ...f.tasks] };
          }
          return f;
        }),
      );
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
                      title: updates.title,
                      priority: updates.priority,
                      due: updates.due,
                      notes: updates.notes,
                      quadrant: nextQuad,
                      kanbanStage: nextStage,
                      tags: nextTags,
                    }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  // Drag-and-drop between projects / lists
  const handleDropTaskToProject = async (
    taskId: string,
    fromListId: string,
    toListId: string,
  ) => {
    if (fromListId === toListId) return;
    const sourceFolder = combinedFolders.find((f) => f.id === fromListId);
    const destFolder = combinedFolders.find((f) => f.id === toListId);
    const task = sourceFolder?.tasks.find((t) => t.id === taskId);
    if (!task || !sourceFolder || !destFolder) return;

    if (task.source === 'google' && destFolder.source === 'google') {
      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Connect to Google to move tasks across Google lists.');
        return;
      }
      const subtasks = sourceFolder.tasks.filter((t) => t.parentId === task.id);
      try {
        const createdParent = await moveGoogleTaskAcrossLists(
          token,
          fromListId,
          toListId,
          task,
          subtasks,
          {
            title: task.title,
            due: task.due,
            notes: task.notes,
          },
        );
        updateGoogleTaskMeta(createdParent.id, {
          priority: task.priority,
          quadrant: task.quadrant,
          kanbanStage: task.kanbanStage,
          tags: task.tags,
        });
        await syncGoogleTasks(token);
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Unable to move task across lists.',
          );
        }
      }
      return;
    }

    if (task.source === 'local' && destFolder.source === 'local') {
      const subtasks = sourceFolder.tasks.filter((t) => t.parentId === task.id);
      const movedParent: ProjectTask = { ...task, listId: toListId, parentId: undefined };
      const movedSubs = subtasks.map((s) => ({ ...s, listId: toListId }));

      setLocalFolders((prev) =>
        prev.map((f) => {
          if (f.id === fromListId) {
            return {
              ...f,
              tasks: f.tasks.filter((t) => t.id !== task.id && t.parentId !== task.id),
            };
          }
          if (f.id === toListId) {
            return { ...f, tasks: [movedParent, ...movedSubs, ...f.tasks] };
          }
          return f;
        }),
      );
    }
  };

  // Drag-and-drop reordering, indenting as subtask, and unindenting back to top-level
  const handlePlaceTask = async (params: {
    taskId: string;
    fromListId: string;
    targetListId: string;
    targetParentId?: string;
    previousTaskId?: string;
  }) => {
    const { taskId, fromListId, targetListId, targetParentId, previousTaskId } = params;
    if (taskId === targetParentId || taskId === previousTaskId) return;

    const sourceFolder = combinedFolders.find((f) => f.id === fromListId);
    const targetFolder = combinedFolders.find((f) => f.id === targetListId);
    const dragged = sourceFolder?.tasks.find((t) => t.id === taskId);
    if (!dragged || !targetFolder) return;

    if (targetParentId) {
      const hasChildren = sourceFolder?.tasks.some((t) => t.parentId === taskId);
      if (hasChildren) return;
    }

    if (dragged.source === 'google' && targetFolder.source === 'google') {
      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Connect to Google to reorder or nest Google Tasks.');
        return;
      }
      try {
        if (dragged.listId === targetListId) {
          await moveGoogleTask(token, targetListId, dragged.id, {
            parentId: targetParentId,
            previousTaskId,
          });
        } else {
          const subtasks =
            sourceFolder?.tasks.filter((t) => t.parentId === dragged.id) ?? [];
          const createdParent = await moveGoogleTaskAcrossLists(
            token,
            dragged.listId,
            targetListId,
            dragged,
            targetParentId ? [] : subtasks,
            {
              title: dragged.title,
              due: dragged.due,
              notes: dragged.notes,
            },
            targetParentId,
          );
          updateGoogleTaskMeta(createdParent.id, {
            priority: dragged.priority,
            quadrant: dragged.quadrant,
            kanbanStage: dragged.kanbanStage,
            tags: dragged.tags,
          });
          if (previousTaskId) {
            await moveGoogleTask(token, targetListId, createdParent.id, {
              parentId: targetParentId,
              previousTaskId,
            });
          }
        }
        await syncGoogleTasks(token);
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(err instanceof Error ? err.message : 'Unable to move task.');
        }
      }
      return;
    }

    if (dragged.source === 'local' && targetFolder.source === 'local') {
      const insertIntoTaskArray = (
        tasks: ProjectTask[],
        item: ProjectTask,
        itemSubtasks: ProjectTask[] = [],
      ): ProjectTask[] => {
        const nextItem: ProjectTask = {
          ...item,
          listId: targetListId,
          parentId: targetParentId,
        };
        const block = [
          nextItem,
          ...itemSubtasks.map((s) => ({ ...s, listId: targetListId })),
        ];

        if (previousTaskId) {
          const idx = tasks.findIndex((t) => t.id === previousTaskId);
          if (idx >= 0) {
            let insertAt = idx + 1;
            while (insertAt < tasks.length && tasks[insertAt].parentId === previousTaskId) {
              insertAt += 1;
            }
            return [...tasks.slice(0, insertAt), ...block, ...tasks.slice(insertAt)];
          }
        }
        const firstSiblingIdx = tasks.findIndex((t) =>
          targetParentId ? t.parentId === targetParentId : !t.parentId,
        );
        if (firstSiblingIdx >= 0) {
          return [
            ...tasks.slice(0, firstSiblingIdx),
            ...block,
            ...tasks.slice(firstSiblingIdx),
          ];
        }
        return [...block, ...tasks];
      };

      setLocalFolders((prev) =>
        prev.map((f) => {
          if (f.id === fromListId && fromListId === targetListId) {
            const attachedSubtasks = targetParentId
              ? []
              : f.tasks.filter((t) => t.parentId === dragged.id);
            const withoutDragged = f.tasks.filter(
              (t) => t.id !== dragged.id && (targetParentId ? true : t.parentId !== dragged.id),
            );
            return {
              ...f,
              tasks: insertIntoTaskArray(withoutDragged, dragged, attachedSubtasks),
            };
          }
          if (f.id === fromListId) {
            return {
              ...f,
              tasks: f.tasks.filter((t) => t.id !== dragged.id && t.parentId !== dragged.id),
            };
          }
          if (f.id === targetListId) {
            const subtasks = targetParentId
              ? []
              : (sourceFolder?.tasks.filter((t) => t.parentId === dragged.id) ?? []);
            return {
              ...f,
              tasks: insertIntoTaskArray(f.tasks, dragged, subtasks),
            };
          }
          return f;
        }),
      );
    }
  };

  const handleMoveQuadrant = async (task: ProjectTask, quadrant: EisenhowerQuadrant) => {
    const nextPriority: PriorityLevel =
      quadrant === 'q1'
        ? 'high'
        : quadrant === 'q2'
          ? 'medium'
          : quadrant === 'q3'
            ? 'low'
            : 'none';

    if (task.source === 'google') {
      updateGoogleTaskMeta(task.id, { priority: nextPriority, quadrant });
      return;
    }

    await handleUpdateTask(task, {
      title: task.title,
      priority: nextPriority,
      due: task.due,
      notes: task.notes,
      tags: task.tags,
      quadrant,
      kanbanStage: task.kanbanStage,
    });
  };

  const handleMoveKanbanStage = async (task: ProjectTask, stage: KanbanStage) => {
    const nextStatus = stage === 'done' ? 'completed' : 'needsAction';
    if (task.source === 'google') {
      updateGoogleTaskMeta(task.id, { kanbanStage: stage });
      if (nextStatus === task.status) {
        return;
      }

      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Connect to Google to update task completion.');
        return;
      }
      setGoogleFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId
            ? {
                ...f,
                tasks: f.tasks.map((t) =>
                  t.id === task.id ? { ...t, status: nextStatus, kanbanStage: stage } : t,
                ),
              }
            : f,
        ),
      );
      try {
        await updateGoogleTask(token, task.listId, task.id, {
          status: nextStatus,
        });
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) handleAuthExpired();
      }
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
                      status: nextStatus,
                      kanbanStage: stage,
                      completedAt:
                        nextStatus === 'completed' ? formatManilaOffsetIso(new Date()) : undefined,
                    }
                  : t,
              ),
            }
          : f,
      ),
    );
  };

  const handleRescheduleTaskDue = async (task: ProjectTask, dueYmd?: string) => {
    await handleUpdateTask(task, {
      title: task.title,
      priority: task.priority,
      due: dueYmd,
      notes: task.notes,
      tags: task.tags,
      quadrant: task.quadrant,
      kanbanStage: task.kanbanStage,
    });
  };

  const handleMoveTask = async (task: ProjectTask, direction: 'up' | 'down') => {
    const folder = combinedFolders.find((f) => f.id === task.listId);
    if (!folder) return;

    const siblings = folder.tasks.filter(
      (t) => (t.parentId || '') === (task.parentId || '') && t.status === task.status,
    );
    const idx = siblings.findIndex((s) => s.id === task.id);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= siblings.length) return;

    const reorderedSiblings = [...siblings];
    const [moved] = reorderedSiblings.splice(idx, 1);
    reorderedSiblings.splice(targetIdx, 0, moved);

    const newPreviousSibling = targetIdx > 0 ? reorderedSiblings[targetIdx - 1] : undefined;

    const reorderFolderTasks = (tasksList: ProjectTask[]): ProjectTask[] => {
      const siblingIds = new Set(siblings.map((s) => s.id));
      let cursor = 0;
      return tasksList.map((item) => {
        if (siblingIds.has(item.id)) {
          const replacement = reorderedSiblings[cursor];
          cursor += 1;
          return replacement;
        }
        return item;
      });
    };

    if (task.source === 'google') {
      const token = await getAccessToken();
      if (!token || !navigator.onLine) {
        setTasksSyncError('Connect to Google to reorder Google Tasks.');
        return;
      }

      setGoogleFolders((prev) =>
        prev.map((f) =>
          f.id === task.listId ? { ...f, tasks: reorderFolderTasks(f.tasks) } : f,
        ),
      );

      try {
        await moveGoogleTask(token, task.listId, task.id, {
          parentId: task.parentId,
          previousTaskId: newPreviousSibling?.id,
        });
        await syncGoogleTasks(token);
      } catch (err) {
        if (err instanceof TasksApiError && err.status === 401) {
          handleAuthExpired();
        } else {
          setTasksSyncError(
            err instanceof Error ? err.message : 'Unable to reorder task in Google Tasks.',
          );
          syncGoogleTasks(token);
        }
      }
      return;
    }

    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId ? { ...f, tasks: reorderFolderTasks(f.tasks) } : f,
      ),
    );
  };

  // Soft Trash + Restore + Permanent Delete
  const handleTrashTask = async (task: ProjectTask) => {
    const snapshot: ProjectTask = { ...task, deletedAt: formatManilaOffsetIso(new Date()) };
    setTrashedTasks((prev) => [snapshot, ...prev.filter((t) => t.id !== task.id)]);

    if (task.source === 'google') {
      const token = await getAccessToken();
      if (token && navigator.onLine) {
        try {
          await deleteGoogleTask(token, task.listId, task.id);
          setGoogleFolders((prev) =>
            prev.map((f) =>
              f.id === task.listId
                ? {
                    ...f,
                    tasks: f.tasks.filter((t) => t.id !== task.id && t.parentId !== task.id),
                  }
                : f,
            ),
          );
        } catch (err) {
          if (err instanceof TasksApiError && err.status === 401) {
            handleAuthExpired();
          }
        }
      }
      if (activeFocusItem?.googleTaskId === task.id) setActiveFocusItem(null);
      return;
    }

    setLocalFolders((prev) =>
      prev.map((f) =>
        f.id === task.listId
          ? {
              ...f,
              tasks: f.tasks.filter((t) => t.id !== task.id && t.parentId !== task.id),
            }
          : f,
      ),
    );
    if (activeFocusItem?.id === `local:${task.id}`) setActiveFocusItem(null);
  };

  const handleRestoreTask = async (task: ProjectTask) => {
    setTrashedTasks((prev) => prev.filter((t) => t.id !== task.id));
    const cleaned: ProjectTask = { ...task, deletedAt: undefined };

    if (task.source === 'google') {
      const token = await getAccessToken();
      const targetList = googleFolders.some((f) => f.id === task.listId)
        ? task.listId
        : googleFolders[0]?.id;
      if (token && navigator.onLine && targetList) {
        try {
          const recreated = await createGoogleTask(token, targetList, {
            title: cleaned.title,
            notes: cleaned.notes,
            due: cleaned.due,
            status: cleaned.status,
          });
          updateGoogleTaskMeta(recreated.id, {
            priority: cleaned.priority,
            quadrant: cleaned.quadrant,
            kanbanStage: cleaned.kanbanStage,
            tags: cleaned.tags,
          });
          setGoogleFolders((prev) =>
            prev.map((f) =>
              f.id === targetList ? { ...f, tasks: [recreated, ...f.tasks] } : f,
            ),
          );
          return;
        } catch (err) {
          if (err instanceof TasksApiError && err.status === 401) handleAuthExpired();
        }
      }
    }

    const fallbackLocalId = localFolders[0]?.id;
    const destId = localFolders.some((f) => f.id === cleaned.listId)
      ? cleaned.listId
      : fallbackLocalId;
    if (destId) {
      setLocalFolders((prev) =>
        prev.map((f) =>
          f.id === destId
            ? { ...f, tasks: [{ ...cleaned, source: 'local', listId: destId }, ...f.tasks] }
            : f,
        ),
      );
    }
  };

  const handlePermanentDeleteTask = async (task: ProjectTask) => {
    setTrashedTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  // Event Countdowns handlers
  const handleAddNewCountdown = async (input: {
    title: string;
    targetIso: string;
    accent: CountdownAccent;
    saveToGoogleCalendar: boolean;
    calendarId?: string;
  }) => {
    let createdEventId: string | undefined;
    let calName: string | undefined;

    if (input.saveToGoogleCalendar) {
      const token = await getAccessToken();
      const calId = input.calendarId || 'primary';
      if (token && navigator.onLine) {
        try {
          const endIso = formatManilaOffsetIso(
            new Date(new Date(input.targetIso).getTime() + 60 * 60 * 1000),
          );
          const created = await createCustomCalendarEvent(token, calId, {
            summary: input.title,
            startIso: input.targetIso,
            endIso,
          });
          createdEventId = created.eventId;
          calName =
            writableCalendars.find((c) => c.id === calId)?.summary || 'Google Calendar';
          refreshEventsOnly();
        } catch (err) {
          if (err instanceof CalendarApiError && err.status === 401) {
            handleAuthExpired();
          }
        }
      }
    }

    const newCountdown: EventCountdown = {
      id: generateId(),
      title: input.title,
      targetIso: input.targetIso,
      accent: input.accent,
      calendarId: input.saveToGoogleCalendar ? input.calendarId : undefined,
      calendarEventId: createdEventId,
      calendarName: calName,
    };

    setCountdowns((prev) => [newCountdown, ...prev]);
  };

  const handlePinCalendarEvent = (
    event: UpcomingCalendarEvent,
    accent: CountdownAccent = 'indigo',
  ) => {
    if (countdowns.some((c) => c.calendarEventId === event.id)) return;
    const pinned: EventCountdown = {
      id: generateId(),
      title: event.summary,
      targetIso: event.start,
      accent,
      calendarId: event.calendarId,
      calendarEventId: event.id,
      calendarName: event.calendarName,
    };
    setCountdowns((prev) => [pinned, ...prev]);
  };

  const handleUnpinCountdown = (id: string) => {
    setCountdowns((prev) => prev.filter((c) => c.id !== id));
  };

  const handleReorderCountdown = (id: string, direction: 'left' | 'right') => {
    setCountdowns((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  // Two-Way Calendar Event Save / Reschedule / Delete
  const handleSaveCalendarEvent = async (input: {
    existingEvent?: UpcomingCalendarEvent;
    calendarId: string;
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    isAllDay: boolean;
  }) => {
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;

    try {
      if (input.existingEvent) {
        const existing = input.existingEvent;
        const patch: {
          summary?: string;
          description?: string | null;
          startIso?: string;
          endIso?: string;
          isAllDay?: boolean;
        } = {};
        if (input.summary !== existing.summary) {
          patch.summary = input.summary;
        }
        if (input.description !== (existing.description || '')) {
          patch.description = input.description;
        }
        const datesChanged =
          input.isAllDay !== existing.isAllDay ||
          (input.isAllDay
            ? input.startIso.slice(0, 10) !== existing.start.slice(0, 10) ||
              input.endIso.slice(0, 10) !== existing.end.slice(0, 10)
            : formatManilaOffsetIso(input.startIso) !== formatManilaOffsetIso(existing.start) ||
              formatManilaOffsetIso(input.endIso) !== formatManilaOffsetIso(existing.end));
        if (datesChanged) {
          patch.startIso = input.startIso;
          patch.endIso = input.endIso;
          patch.isAllDay = input.isAllDay;
        }
        if (Object.keys(patch).length === 0) return;
        await updateCalendarEvent(token, existing.calendarId, existing.id, patch);
      } else {
        await createCustomCalendarEvent(token, input.calendarId, {
          summary: input.summary,
          description: input.description || undefined,
          startIso: input.startIso,
          endIso: input.endIso,
          isAllDay: input.isAllDay,
        });
      }
      await refreshEventsOnly();
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
      } else {
        setStatusBanner({
          type: 'error',
          title: 'Calendar event update failed',
          detail: err instanceof Error ? err.message : 'Unable to save calendar event.',
        });
      }
    }
  };

  const handleRescheduleCalendarEvent = async (
    ev: UpcomingCalendarEvent,
    newStartIso: string,
    newEndIso: string,
  ) => {
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;

    // Optimistic update
    setCalendarEvents((prev) =>
      prev.map((item) =>
        item.id === ev.id && item.calendarId === ev.calendarId
          ? { ...item, start: newStartIso, end: newEndIso }
          : item,
      ),
    );

    try {
      await updateCalendarEvent(token, ev.calendarId, ev.id, {
        startIso: newStartIso,
        endIso: newEndIso,
        isAllDay: ev.isAllDay,
      });
      await refreshEventsOnly();
    } catch (err) {
      await refreshEventsOnly();
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
      }
    }
  };

  const handleDeleteCalendarEvent = async (event: UpcomingCalendarEvent) => {
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;
    try {
      await deleteCalendarEvent(token, event.calendarId, event.id);
      setCalendarEvents((prev) => prev.filter((e) => e.id !== event.id));
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
      } else {
        setStatusBanner({
          type: 'error',
          title: 'Could not delete calendar event',
          detail: err instanceof Error ? err.message : 'Delete failed.',
        });
      }
    }
  };

  const handleToggleCalendarVisibility = (calendarId: string) => {
    setHiddenCalendarIds((prev) => ({
      ...prev,
      [calendarId]: !prev[calendarId],
    }));
  };

  // Habits CRUD + Measurable, Multi-Routine & Partial Google Calendar Rule
  const handleCreateHabit = (input: HabitCreatePayload) => {
    const newHabit: Habit = {
      id: `habit-${generateId()}`,
      title: input.title,
      accent: input.accent,
      icon: input.icon || 'sparkles',
      frequency: input.frequency,
      daysOfWeek: input.daysOfWeek,
      timesPerWeek: input.timesPerWeek,
      specificDates: input.specificDates,
      timeOfDay: input.timeOfDay,
      scheduledTime: input.scheduledTime,
      routineSlots: input.routineSlots,
      habitType: input.habitType || 'boolean',
      targetValue: input.habitType === 'measurable' ? input.targetValue || 1 : undefined,
      unit: input.habitType === 'measurable' ? input.unit || 'units' : undefined,
      createdAt: formatManilaOffsetIso(new Date()),
      completions: {},
    };
    setHabits((prev) => [newHabit, ...prev]);
  };

  const handleUpdateHabit = (habitId: string, updates: HabitCreatePayload) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === habitId ? { ...h, ...updates } : h)),
    );
  };

  const handleDeleteHabit = (habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
  };

  const buildHabitCalendarTiming = (
    ymd: string,
    scheduledTime?: string,
    completedAt?: string,
    mode: 'scheduled' | 'actual' = 'scheduled',
  ): { isAllDay: boolean; startIso: string; endIso: string } => {
    if (scheduledTime && /^\d{2}:\d{2}/.test(scheduledTime)) {
      if (mode === 'scheduled') {
        const [py, pm, pd] = ymd.split('-').map(Number);
        const [hh, mm] = scheduledTime.split(':').map(Number);
        const start = makeManilaDate(py, pm, pd, hh, mm, 0);
        const end = new Date(start.getTime() + 30 * 60000);
        return {
          isAllDay: false,
          startIso: formatManilaOffsetIso(start),
          endIso: formatManilaOffsetIso(end),
        };
      }
      const actualDate = completedAt ? new Date(completedAt) : new Date();
      const safeStart = Number.isNaN(actualDate.getTime()) ? new Date() : actualDate;
      const safeEnd = new Date(safeStart.getTime() + 30 * 60000);
      return {
        isAllDay: false,
        startIso: formatManilaOffsetIso(safeStart),
        endIso: formatManilaOffsetIso(safeEnd),
      };
    }

    return {
      isAllDay: true,
      startIso: ymd,
      endIso: addDaysToYmd(ymd, 1),
    };
  };

  const syncCompletedHabitToCalendar = async (
    habit: Habit,
    ymd: string,
    options?: {
      slotId?: string;
      slotLabel?: string;
      scheduledTime?: string;
      completedAt?: string;
      mode?: 'scheduled' | 'actual';
      refreshAfter?: boolean;
    },
  ) => {
    if (!habitsCalendarId || habitsCalendarId === 'none') return;
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;

    const timing = buildHabitCalendarTiming(
      ymd,
      options?.scheduledTime,
      options?.completedAt,
      options?.mode || 'scheduled',
    );
    const summary = options?.slotLabel
      ? `${habit.title} — ${options.slotLabel}`
      : habit.title;

    try {
      const created = await createCustomCalendarEvent(token, habitsCalendarId, {
        summary,
        startIso: timing.startIso,
        endIso: timing.endIso,
        isAllDay: timing.isAllDay,
      });
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== habit.id || !h.completions[ymd]) return h;
          const prevEntry = h.completions[ymd];
          if (options?.slotId) {
            const prevSlot = prevEntry.slotCompletions?.[options.slotId];
            return {
              ...h,
              completions: {
                ...h.completions,
                [ymd]: {
                  ...prevEntry,
                  slotCompletions: {
                    ...(prevEntry.slotCompletions || {}),
                    [options.slotId]: {
                      completedAt:
                        options.completedAt ||
                        prevSlot?.completedAt ||
                        prevEntry.completedAt,
                      calendarEventId: created.eventId,
                      calendarId: habitsCalendarId,
                      syncTimeMode: options.mode || 'scheduled',
                    },
                  },
                },
              },
            };
          }
          return {
            ...h,
            completions: {
              ...h.completions,
              [ymd]: {
                ...prevEntry,
                calendarEventId: created.eventId,
                calendarId: habitsCalendarId,
                ...(options?.scheduledTime
                  ? { syncTimeMode: options.mode || 'scheduled' }
                  : {}),
              },
            },
          };
        }),
      );
      if (options?.refreshAfter !== false) {
        refreshEventsOnly();
      }
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) handleAuthExpired();
    }
  };

  const removeHabitCalendarEvent = async (calendarId?: string, calendarEventId?: string) => {
    if (!calendarId || !calendarEventId) return;
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;
    try {
      await deleteCalendarEvent(token, calendarId, calendarEventId);
      refreshEventsOnly();
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) handleAuthExpired();
    }
  };

  const handleLogHabitValue = async (
    habitId: string,
    ymd: string,
    nextValue: number,
    explicitSlotIds?: string[],
  ) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;

    const isMeasurable = habit.habitType === 'measurable' && (habit.targetValue ?? 0) > 0;
    const slots = !isMeasurable && habit.routineSlots ? habit.routineSlots : [];
    const target = isMeasurable
      ? (habit.targetValue as number)
      : slots.length > 0
        ? slots.length
        : 1;
    const existing = habit.completions[ymd];
    const isNowComplete = nextValue >= target;
    const nowIso = formatManilaOffsetIso(new Date());

    const resolvedSlotIds =
      explicitSlotIds !== undefined
        ? explicitSlotIds
        : slots.length > 0
          ? isNowComplete
            ? slots.map((s) => s.id)
            : nextValue <= 0
              ? []
              : existing?.slotIds
          : undefined;

    if (nextValue <= 0) {
      const slotEventsToRemove = Object.values(existing?.slotCompletions || {}).filter(
        (sc) => sc.calendarId && sc.calendarEventId,
      );
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id !== habitId) return h;
          const nextCompletions = { ...h.completions };
          delete nextCompletions[ymd];
          return { ...h, completions: nextCompletions };
        }),
      );
      await removeHabitCalendarEvent(existing?.calendarId, existing?.calendarEventId);
      for (const sc of slotEventsToRemove) {
        await removeHabitCalendarEvent(sc.calendarId, sc.calendarEventId);
      }
      return;
    }

    const buildNextSlotCompletions = () => {
      if (!resolvedSlotIds || slots.length === 0) return existing?.slotCompletions;
      const nextMap: NonNullable<Habit['completions'][string]['slotCompletions']> = {};
      for (const sid of resolvedSlotIds) {
        const prevSlot = existing?.slotCompletions?.[sid];
        nextMap[sid] = prevSlot || { completedAt: nowIso };
      }
      return nextMap;
    };

    if (!isNowComplete) {
      const nextSlotCompletions = buildNextSlotCompletions();
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? {
                ...h,
                completions: {
                  ...h.completions,
                  [ymd]: {
                    completedAt: nowIso,
                    value: nextValue,
                    ...(resolvedSlotIds ? { slotIds: resolvedSlotIds } : {}),
                    ...(nextSlotCompletions ? { slotCompletions: nextSlotCompletions } : {}),
                  },
                },
              }
            : h,
        ),
      );
      await removeHabitCalendarEvent(existing?.calendarId, existing?.calendarEventId);
      return;
    }

    const nextSlotCompletions = buildNextSlotCompletions();
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? {
              ...h,
              completions: {
                ...h.completions,
                [ymd]: {
                  completedAt: nowIso,
                  value: nextValue,
                  ...(resolvedSlotIds ? { slotIds: resolvedSlotIds } : {}),
                  ...(nextSlotCompletions ? { slotCompletions: nextSlotCompletions } : {}),
                  calendarEventId: existing?.calendarEventId,
                  calendarId: existing?.calendarId,
                  syncTimeMode: existing?.syncTimeMode,
                },
              },
            }
          : h,
      ),
    );

    const canSyncNow = Boolean(
      habitsCalendarId && habitsCalendarId !== 'none' && hasValidToken && isOnline,
    );

    if (!canSyncNow || existing?.calendarEventId) {
      return;
    }

    // If multi-routine habit completed all at once: check if individual slots are already synced or have scheduled times
    if (slots.length > 0) {
      const hasAnyTimedSlot = slots.some((s) => Boolean(s.scheduledTime));
      if (hasAnyTimedSlot) {
        const unsyncedTimed = slots.filter(
          (s) => s.scheduledTime && !nextSlotCompletions?.[s.id]?.calendarEventId,
        );
        if (unsyncedTimed.length > 0) {
          setPendingHabitSyncPrompt({
            kind: 'batch',
            timedCount: unsyncedTimed.length,
            untimedCount: 0,
          });
        }
        return;
      }
      await syncCompletedHabitToCalendar(habit, ymd, { completedAt: nowIso });
      return;
    }

    if (habit.scheduledTime) {
      setPendingHabitSyncPrompt({
        kind: 'single',
        habitId: habit.id,
        habitTitle: habit.title,
        ymd,
        scheduledTime: habit.scheduledTime,
        completedAt: nowIso,
      });
      return;
    }

    await syncCompletedHabitToCalendar(habit, ymd, { completedAt: nowIso });
  };

  const handleToggleHabitDate = async (habitId: string, ymd: string) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;
    const dayInfo = getHabitDayStatus(habit, ymd);
    if (dayInfo.status === 'complete') {
      await handleLogHabitValue(habitId, ymd, 0, []);
    } else {
      const allSlotIds =
        habit.habitType !== 'measurable' && habit.routineSlots
          ? habit.routineSlots.map((s) => s.id)
          : undefined;
      await handleLogHabitValue(habitId, ymd, dayInfo.target, allSlotIds);
    }
  };

  const handleToggleHabitSlot = async (habitId: string, ymd: string, slotId: string) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;
    const dayInfo = getHabitDayStatus(habit, ymd);
    const current = dayInfo.completedSlotIds;
    const wasChecked = current.includes(slotId);
    const existing = habit.completions[ymd];
    const slot = habit.routineSlots?.find((s) => s.id === slotId);
    const nowIso = formatManilaOffsetIso(new Date());

    if (wasChecked) {
      const nextSlotIds = current.filter((id) => id !== slotId);
      const removedSlotEvent = existing?.slotCompletions?.[slotId];
      const nextSlotCompletions = { ...(existing?.slotCompletions || {}) };
      delete nextSlotCompletions[slotId];

      if (nextSlotIds.length === 0) {
        setHabits((prev) =>
          prev.map((h) => {
            if (h.id !== habitId) return h;
            const nextCompletions = { ...h.completions };
            delete nextCompletions[ymd];
            return { ...h, completions: nextCompletions };
          }),
        );
      } else {
        setHabits((prev) =>
          prev.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  completions: {
                    ...h.completions,
                    [ymd]: {
                      completedAt: existing?.completedAt || nowIso,
                      value: nextSlotIds.length,
                      slotIds: nextSlotIds,
                      slotCompletions: nextSlotCompletions,
                    },
                  },
                }
              : h,
          ),
        );
      }

      if (removedSlotEvent?.calendarId && removedSlotEvent?.calendarEventId) {
        await removeHabitCalendarEvent(
          removedSlotEvent.calendarId,
          removedSlotEvent.calendarEventId,
        );
      }
      if (existing?.calendarId && existing?.calendarEventId) {
        await removeHabitCalendarEvent(existing.calendarId, existing.calendarEventId);
      }
      return;
    }

    const nextSlotIds = [...current, slotId];
    const nextSlotCompletions: NonNullable<Habit['completions'][string]['slotCompletions']> = {};
    for (const sid of nextSlotIds) {
      if (sid === slotId) {
        nextSlotCompletions[sid] = { completedAt: nowIso };
      } else {
        nextSlotCompletions[sid] = existing?.slotCompletions?.[sid] || {
          completedAt: existing?.completedAt || nowIso,
        };
      }
    }

    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? {
              ...h,
              completions: {
                ...h.completions,
                [ymd]: {
                  completedAt: nowIso,
                  value: nextSlotIds.length,
                  slotIds: nextSlotIds,
                  slotCompletions: nextSlotCompletions,
                  calendarEventId: existing?.calendarEventId,
                  calendarId: existing?.calendarId,
                  syncTimeMode: existing?.syncTimeMode,
                },
              },
            }
          : h,
      ),
    );

    const canSyncNow = Boolean(
      habitsCalendarId && habitsCalendarId !== 'none' && hasValidToken && isOnline,
    );
    if (!canSyncNow) return;

    if (slot?.scheduledTime) {
      setPendingHabitSyncPrompt({
        kind: 'single',
        habitId: habit.id,
        habitTitle: habit.title,
        slotId: slot.id,
        slotLabel: slot.label,
        ymd,
        scheduledTime: slot.scheduledTime,
        completedAt: nowIso,
      });
      return;
    }

    const target = habit.routineSlots?.length || 1;
    const allUntimed = (habit.routineSlots || []).every((s) => !s.scheduledTime);
    if (nextSlotIds.length >= target && allUntimed && !existing?.calendarEventId) {
      await syncCompletedHabitToCalendar(habit, ymd, { completedAt: nowIso });
    }
  };

  const executeSyncPendingHabits = async (timedMode: 'scheduled' | 'actual') => {
    if (!habitsCalendarId || habitsCalendarId === 'none') return;
    const token = await getAccessToken();
    if (!token || !navigator.onLine) return;

    setIsSyncingHabits(true);
    try {
      let syncedAny = false;
      for (const h of habits) {
        const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
        const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];

        for (const [ymd, entry] of Object.entries(h.completions)) {
          const dayStatus = getHabitDayStatus(h, ymd);

          if (slots.length > 0 && slots.some((s) => Boolean(s.scheduledTime))) {
            for (const slot of slots) {
              if (!dayStatus.completedSlotIds.includes(slot.id)) continue;
              const slotMeta = entry.slotCompletions?.[slot.id];
              if (slotMeta?.calendarEventId || entry.calendarEventId) continue;
              if (!slot.scheduledTime) continue;

              const completedAt = slotMeta?.completedAt || entry.completedAt;
              await syncCompletedHabitToCalendar(h, ymd, {
                slotId: slot.id,
                slotLabel: slot.label,
                scheduledTime: slot.scheduledTime,
                completedAt,
                mode: timedMode,
                refreshAfter: false,
              });
              syncedAny = true;
            }
          } else if (!entry.calendarEventId && dayStatus.status === 'complete') {
            await syncCompletedHabitToCalendar(h, ymd, {
              scheduledTime: h.scheduledTime,
              completedAt: entry.completedAt,
              mode: timedMode,
              refreshAfter: false,
            });
            syncedAny = true;
          }
        }
      }

      if (syncedAny) {
        await refreshEventsOnly();
      }
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
      }
    } finally {
      setIsSyncingHabits(false);
    }
  };

  const handleSyncPendingHabits = async () => {
    if (!habitsCalendarId || habitsCalendarId === 'none') return;
    if (!hasValidToken || !navigator.onLine) return;

    let timedCount = 0;
    let untimedCount = 0;

    for (const h of habits) {
      const isMeasurable = h.habitType === 'measurable' && (h.targetValue ?? 0) > 0;
      const slots = !isMeasurable && h.routineSlots ? h.routineSlots : [];
      for (const [ymd, entry] of Object.entries(h.completions)) {
        const dayStatus = getHabitDayStatus(h, ymd);
        if (slots.length > 0 && slots.some((s) => Boolean(s.scheduledTime))) {
          for (const slot of slots) {
            if (!dayStatus.completedSlotIds.includes(slot.id)) continue;
            if (entry.slotCompletions?.[slot.id]?.calendarEventId || entry.calendarEventId) continue;
            if (slot.scheduledTime) timedCount += 1;
          }
        } else if (!entry.calendarEventId && dayStatus.status === 'complete') {
          if (h.scheduledTime) timedCount += 1;
          else untimedCount += 1;
        }
      }
    }

    if (timedCount > 0) {
      setPendingHabitSyncPrompt({ kind: 'batch', timedCount, untimedCount });
      return;
    }

    await executeSyncPendingHabits('scheduled');
  };

  const handleChooseHabitSyncTimeMode = async (mode: 'scheduled' | 'actual') => {
    const prompt = pendingHabitSyncPrompt;
    if (!prompt) return;
    setPendingHabitSyncPrompt(null);

    if (prompt.kind === 'batch') {
      await executeSyncPendingHabits(mode);
      return;
    }

    const habit = habits.find((h) => h.id === prompt.habitId);
    if (!habit) return;
    await syncCompletedHabitToCalendar(habit, prompt.ymd, {
      slotId: prompt.slotId,
      slotLabel: prompt.slotLabel,
      scheduledTime: prompt.scheduledTime,
      completedAt: prompt.completedAt,
      mode,
    });
  };

  // Session sync controls
  const handleSyncSingleSession = async (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    setSyncingSessionId(sessionId);
    try {
      await syncSessionToCalendar(target, true);
    } finally {
      setSyncingSessionId(null);
    }
  };

  const handleSyncAllPending = async () => {
    const pending = sessions.filter((s) => s.syncStatus !== 'synced');
    if (pending.length === 0) return;

    setIsSyncingAll(true);
    let syncedCount = 0;
    try {
      for (const session of pending) {
        const ok = await syncSessionToCalendar(session, false);
        if (ok) syncedCount += 1;
      }

      if (syncedCount === pending.length) {
        setStatusBanner({
          type: 'success',
          title: `Synced ${syncedCount} ${
            syncedCount === 1 ? 'session' : 'sessions'
          } to Google Calendar (${targetCalendarLabel})`,
          detail: 'All offline sessions are now up to date.',
        });
      } else {
        setStatusBanner({
          type: 'warning',
          title: `Synced ${syncedCount} of ${pending.length} pending sessions`,
          detail: 'Some sessions could not be synced yet.',
        });
      }
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleDeleteSession = async (
    sessionId: string,
    alsoDeleteFromCalendar: boolean,
  ) => {
    const target = sessions.find((s) => s.id === sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));

    if (
      !alsoDeleteFromCalendar ||
      !target?.calendarEventId ||
      !target?.calendarId
    ) {
      return;
    }

    const token = await getAccessToken();
    if (!token || !navigator.onLine) {
      setStatusBanner({
        type: 'warning',
        title: 'Session deleted locally',
        detail: 'Could not delete the Google Calendar event because you are offline or signed out.',
      });
      return;
    }

    try {
      await deleteCalendarEvent(token, target.calendarId, target.calendarEventId);
      setCalendarEvents((prev) => prev.filter((ev) => ev.id !== target.calendarEventId));
      setStatusBanner({
        type: 'success',
        title: 'Session & Google Calendar event deleted',
        detail: `${target.taskTitle} was removed from Completed Sessions and ${
          target.calendarName || 'Google Calendar'
        }.`,
      });
    } catch (err) {
      if (err instanceof CalendarApiError && (err.status === 404 || err.status === 410)) {
        setCalendarEvents((prev) => prev.filter((ev) => ev.id !== target.calendarEventId));
        setStatusBanner({
          type: 'info',
          title: 'Session deleted',
          detail: 'The linked Google Calendar event had already been removed.',
        });
        return;
      }
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired();
        return;
      }
      setStatusBanner({
        type: 'warning',
        title: 'Session deleted locally, but Calendar delete failed',
        detail: err instanceof Error ? err.message : 'Unable to delete Google Calendar event.',
      });
    }
  };

  // Today totals
  const { todaySeconds, todaySessionCount, completedPomodorosToday } = useMemo(() => {
    let total = 0;
    let count = 0;
    let pomos = 0;
    for (const s of sessions) {
      if (isTodayLocal(s.endTime)) {
        total += s.durationSeconds;
        count += 1;
        if (s.timerMode === 'pomodoro') pomos += 1;
      }
    }
    return { todaySeconds: total, todaySessionCount: count, completedPomodorosToday: pomos };
  }, [sessions]);

  const upcomingOnlyEvents = useMemo(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    return calendarEvents.filter((ev) => new Date(ev.end).getTime() >= cutoff);
  }, [calendarEvents]);

  // Dashboard Today's priority tasks preview
  const todayPreviewTasks = useMemo(() => {
    const todayYmd = getLocalTodayYmd();
    const open: Array<{ task: ProjectTask; folderTitle: string }> = [];
    for (const folder of combinedFolders) {
      for (const task of folder.tasks) {
        if (task.deletedAt || task.status === 'completed') continue;
        open.push({ task, folderTitle: folder.title });
      }
    }
    open.sort((a, b) => {
      const aToday = a.task.due === todayYmd ? 0 : 1;
      const bToday = b.task.due === todayYmd ? 0 : 1;
      if (aToday !== bToday) return aToday - bToday;
      const order: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2, none: 3 };
      return order[a.task.priority] - order[b.task.priority];
    });
    return open.slice(0, 6);
  }, [combinedFolders]);

  // Global search results across Tasks, Habits, Countdowns, Calendar Events
  const globalSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      kind: 'Task' | 'Habit' | 'Countdown' | 'Event';
      title: string;
      subtitle: string;
      onSelect: () => void;
    }> = [];

    for (const folder of combinedFolders) {
      for (const t of folder.tasks) {
        if (t.deletedAt) continue;
        if (t.title.toLowerCase().includes(q) || folder.title.toLowerCase().includes(q)) {
          results.push({
            id: `task-${t.id}`,
            kind: 'Task',
            title: t.title,
            subtitle: folder.title,
            onSelect: () => {
              setSidebarFilter({ type: 'folder', folderId: folder.id });
              setTaskViewMode('list');
              setActiveTab('tasks');
            },
          });
        }
      }
    }

    for (const h of habits) {
      if (h.title.toLowerCase().includes(q)) {
        results.push({
          id: `habit-${h.id}`,
          kind: 'Habit',
          title: h.title,
          subtitle:
            h.habitType === 'measurable'
              ? `${h.targetValue} ${h.unit} · ${formatHabitScheduleLabel(h)}`
              : formatHabitScheduleLabel(h),
          onSelect: () => setActiveTab('habits'),
        });
      }
    }

    for (const c of countdowns) {
      if (c.title.toLowerCase().includes(q)) {
        results.push({
          id: `cd-${c.id}`,
          kind: 'Countdown',
          title: c.title,
          subtitle: c.calendarName || 'Milestone',
          onSelect: () => setActiveTab('countdowns'),
        });
      }
    }

    for (const ev of calendarEvents) {
      if (ev.summary.toLowerCase().includes(q)) {
        results.push({
          id: `ev-${ev.calendarId}-${ev.id}`,
          kind: 'Event',
          title: ev.summary,
          subtitle: ev.calendarName,
          onSelect: () => {
            setEditingCalendarEvent(ev);
            setSlotStartDate(null);
            setEventModalOpen(true);
          },
        });
      }
    }

    return results.slice(0, 10);
  }, [searchQuery, combinedFolders, habits, countdowns, calendarEvents]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#111318] text-slate-900 dark:text-slate-100 flex flex-col overflow-x-clip">
      {/* Top App Header */}
      <header className="h-14 bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-sm border-b border-slate-200/80 dark:border-white/[0.07] sticky top-0 z-30 px-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: 3-line Menu Toggle + Brand + Offline Badge */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) {
                setMobileSidebarOpen((v) => !v);
              } else {
                setDesktopSidebarOpen((v) => !v);
              }
            }}
            aria-label="Toggle navigation sidebar"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            Cadence
          </button>

          <OfflineIndicator variant="badge" />
        </div>

        {/* Center: Global "Find anything" Search Bar (Tablet & Laptop) */}
        <div className="relative flex-1 max-w-md hidden sm:block">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find anything..."
            aria-label="Find anything"
            className="w-full h-9 pl-9 pr-8 text-xs bg-slate-100/80 dark:bg-[#111318] border border-slate-200/80 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl shadow-2xl overflow-hidden z-50">
              {globalSearchResults.length === 0 ? (
                <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No matching tasks, habits, countdowns, or events.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] max-h-80 overflow-y-auto">
                  {globalSearchResults.map((res) => (
                    <li key={res.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          res.onSelect();
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {res.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {res.subtitle}
                          </p>
                        </div>
                        <span className="text-[10px] font-medium text-blue-500 shrink-0">
                          {res.kind}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Right: Mobile Search Toggle, + New Quick Menu, PWA Install, Theme Toggle, Settings, Google Sign-In */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className={`sm:hidden p-2 rounded-lg border transition-colors ${
              mobileSearchOpen
                ? 'border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                : 'border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNewMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 h-9 px-2.5 sm:px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">New</span>
            </button>

            {newMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setNewMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl shadow-2xl py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setSidebarFilter({ type: 'all' });
                      setTaskViewMode('list');
                      setActiveTab('tasks');
                      window.setTimeout(
                        () => document.getElementById('quick-task-title')?.focus(),
                        50,
                      );
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                  >
                    <ListTodo className="w-3.5 h-3.5 text-blue-500" />
                    <span>New Task</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setHabitSubView('all');
                      setActiveTab('habits');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                  >
                    <Flame className="w-3.5 h-3.5 text-emerald-500" />
                    <span>New Habit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setActiveTab('countdowns');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                  >
                    <Hourglass className="w-3.5 h-3.5 text-violet-500" />
                    <span>New Countdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setEditingCalendarEvent(null);
                      setSlotStartDate(new Date());
                      setEventModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                  >
                    <CalendarIcon className="w-3.5 h-3.5 text-indigo-500" />
                    <span>New Calendar Event</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setSidebarFilter({ type: 'all' });
                      setTaskViewMode('list');
                      setActiveTab('tasks');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 transition-colors"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-amber-500" />
                    <span>Folders & Projects</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Open Settings"
            title="Settings"
            className={`p-2 rounded-lg border transition-colors ${
              activeTab === 'settings'
                ? 'border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                : 'border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          {!hasValidToken && (
            <GoogleSignInButton
              onClick={handleSignIn}
              disabled={isLoggingIn || !isOnline}
              label={isLoggingIn ? 'Connecting...' : 'Sign in'}
            />
          )}
        </div>
      </header>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="sm:hidden bg-white dark:bg-[#171A21] border-b border-slate-200/80 dark:border-white/[0.07] px-3 py-2.5 relative z-20">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find tasks, habits, events..."
              aria-label="Mobile search"
              autoFocus
              className="w-full h-9 pl-9 pr-8 text-xs bg-slate-100/80 dark:bg-[#111318] border border-slate-200/80 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {searchQuery.trim().length > 0 && (
            <div className="mt-2 bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl shadow-lg overflow-hidden">
              {globalSearchResults.length === 0 ? (
                <p className="px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                  No matching tasks, habits, countdowns, or events.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] max-h-64 overflow-y-auto">
                  {globalSearchResults.map((res) => (
                    <li key={res.id}>
                      <button
                        type="button"
                        onClick={() => {
                          res.onSelect();
                          setSearchQuery('');
                          setMobileSearchOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {res.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {res.subtitle}
                          </p>
                        </div>
                        <span className="text-[10px] font-medium text-blue-500 shrink-0">
                          {res.kind}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile & Tablet Horizontal Quick-Nav Bar (always accessible without drawer) */}
      <nav
        aria-label="Quick views"
        className="lg:hidden bg-white/90 dark:bg-[#151820]/90 border-b border-slate-200/80 dark:border-white/[0.07] px-2.5 py-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {[
          {
            id: 'dashboard',
            label: 'Dashboard',
            icon: LayoutDashboard,
            active: activeTab === 'dashboard',
            onClick: () => setActiveTab('dashboard'),
          },
          {
            id: 'tasks',
            label: 'Tasks',
            icon: ListTodo,
            active: activeTab === 'tasks' && taskViewMode === 'list',
            onClick: () => {
              setSidebarFilter({ type: 'all' });
              setTaskViewMode('list');
              setActiveTab('tasks');
            },
          },
          {
            id: 'matrix',
            label: 'Matrix',
            icon: Grid2X2,
            active: activeTab === 'tasks' && taskViewMode === 'matrix',
            onClick: () => {
              setSidebarFilter({ type: 'all' });
              setTaskViewMode('matrix');
              setActiveTab('tasks');
            },
          },
          {
            id: 'kanban',
            label: 'Kanban',
            icon: Columns3,
            active: activeTab === 'tasks' && taskViewMode === 'kanban',
            onClick: () => {
              setSidebarFilter({ type: 'all' });
              setTaskViewMode('kanban');
              setActiveTab('tasks');
            },
          },
          {
            id: 'timeline',
            label: 'Timeline',
            icon: CalendarClock,
            active: activeTab === 'tasks' && taskViewMode === 'timeline',
            onClick: () => {
              setSidebarFilter({ type: 'all' });
              setTaskViewMode('timeline');
              setActiveTab('tasks');
            },
          },
          {
            id: 'timer',
            label: 'Timer',
            icon: Timer,
            active: activeTab === 'timer',
            onClick: () => setActiveTab('timer'),
          },
          {
            id: 'habits',
            label: 'Habits',
            icon: Flame,
            active: activeTab === 'habits' && habitSubView !== 'matrix',
            onClick: () => {
              setHabitSubView('all');
              setActiveTab('habits');
            },
          },
          {
            id: 'habit-matrix',
            label: 'Habit Matrix',
            icon: Grid3X3,
            active: activeTab === 'habits' && habitSubView === 'matrix',
            onClick: () => {
              setHabitSubView('matrix');
              setActiveTab('habits');
            },
          },
          {
            id: 'calendar',
            label: 'Calendar',
            icon: CalendarIcon,
            active: activeTab === 'calendar',
            onClick: () => setActiveTab('calendar'),
          },
          {
            id: 'countdowns',
            label: 'Countdowns',
            icon: Hourglass,
            active: activeTab === 'countdowns',
            onClick: () => setActiveTab('countdowns'),
          },
          {
            id: 'analytics',
            label: 'Analytics',
            icon: BarChart3,
            active: activeTab === 'analytics',
            onClick: () => setActiveTab('analytics'),
          },
          {
            id: 'settings',
            label: 'Settings',
            icon: Settings,
            active: activeTab === 'settings',
            onClick: () => setActiveTab('settings'),
          },
        ].map((nav) => {
          const Icon = nav.icon;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={nav.onClick}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                nav.active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{nav.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Body Shell: Collapsible Life OS Left Sidebar + Main Viewport */}
      <div className="flex-1 flex min-h-0">
        <Sidebar
          isDesktopOpen={desktopSidebarOpen}
          isMobileOpen={mobileSidebarOpen}
          activeTab={activeTab}
          calendarViewMode={calendarViewMode}
          taskViewMode={taskViewMode}
          folderGroups={folderGroups}
          projects={combinedFolders}
          trashedCount={trashedTasks.length}
          calendars={calendars}
          hiddenCalendarIds={hiddenCalendarIds}
          activeFilter={sidebarFilter}
          habitSubView={habitSubView}
          onCloseDesktop={() => setDesktopSidebarOpen(false)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onSelectTab={(tab) => setActiveTab(tab)}
          onOpenHabitsSubView={(view) => {
            setHabitSubView(view);
            setActiveTab('habits');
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
          onToggleCalendarVisibility={handleToggleCalendarVisibility}
          onDropTaskToProject={handleDropTaskToProject}
          onReorderFolderGroup={handleReorderFolderGroup}
          onMoveProjectToPosition={handleMoveProjectToPosition}
          onOpenNewProject={() => {
            setSidebarFilter({ type: 'all' });
            setTaskViewMode('list');
            setActiveTab('tasks');
          }}
        />

        <main
          className={`flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full ${
            focusBarVisible ? (focusBarMinimized ? 'pb-16' : 'pb-28') : ''
          }`}
        >
          {/* VIEW 1: LIFE OS DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Live Second-by-Second Event Countdowns */}
              <EventCountdowns
                countdowns={countdowns}
                upcomingEvents={upcomingOnlyEvents}
                writableCalendars={writableCalendars}
                isGoogleConnected={hasValidToken}
                isOnline={isOnline}
                variant="dashboard"
                onOpenFullTab={() => setActiveTab('countdowns')}
                onAddNewCountdown={handleAddNewCountdown}
                onPinCalendarEvent={handlePinCalendarEvent}
                onUnpinCountdown={handleUnpinCountdown}
                onReorderCountdown={handleReorderCountdown}
                onStartFocusFromCountdown={(item) => {
                  handleSelectOrStartFocusItem(item, true);
                  setActiveTab('timer');
                }}
              />

              {/* Compact Active Focus Bar */}
              <div className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('timer')}
                    className="font-mono tabular-nums text-2xl font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                  >
                    {formatHMS(displaySeconds)}
                  </button>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {timerMode === 'pomodoro'
                        ? `Pomodoro · ${
                            pomodoroPhase === 'focus'
                              ? 'Focus'
                              : pomodoroPhase === 'shortBreak'
                                ? 'Short Break'
                                : 'Long Break'
                          }`
                        : timerMode === 'countdown'
                          ? 'Countdown'
                          : 'Stopwatch'}{' '}
                      ·{' '}
                      {autoLogSessionsToCalendar
                        ? `Auto-logging to ${targetCalendarLabel}`
                        : 'Saving locally'}
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {activeFocusItem
                        ? activeFocusItem.title
                        : 'Select a task or event to focus'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isRunning ? (
                    <button
                      type="button"
                      onClick={handleStart}
                      disabled={!activeFocusItem}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-40 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{elapsedSeconds > 0 ? 'Resume' : 'Start'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handlePause}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1D212B] text-slate-900 dark:text-white text-xs font-medium hover:bg-slate-200 dark:hover:bg-white/[0.1] transition-colors"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                  )}

                  {(isRunning || elapsedSeconds > 0) && (
                    <button
                      type="button"
                      onClick={handleStop}
                      disabled={elapsedSeconds < 1 || isSavingSession}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop & Log</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveTab('timer')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
                  >
                    Open Timer
                  </button>
                </div>
              </div>

              {/* Dashboard Two-Column Grid: Focus Tasks + Quick Habits + Timeline */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-6 space-y-6">
                  {/* Priority Tasks Preview Card */}
                  <section className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ListTodo className="w-4 h-4 text-blue-500" aria-hidden="true" />
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                          Priority Tasks
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSidebarFilter({ type: 'all' });
                          setActiveTab('tasks');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-500 hover:underline"
                      >
                        <span>All Tasks</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>

                    {todayPreviewTasks.length === 0 ? (
                      <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        No open tasks
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {todayPreviewTasks.map(({ task, folderTitle }) => {
                          const ringColor =
                            task.priority === 'high'
                              ? 'border-rose-500'
                              : task.priority === 'medium'
                                ? 'border-amber-500'
                                : task.priority === 'low'
                                  ? 'border-blue-500'
                                  : 'border-slate-500';
                          const isFocusedRow = activeFocusItem?.id === `${task.source}:${task.id}`;
                          return (
                            <li
                              key={task.id}
                              className={`min-h-[48px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.025] transition-colors ${
                                isFocusedRow ? 'bg-blue-50/70 dark:bg-blue-500/[0.08]' : ''
                              }`}
                            >
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleComplete(task)}
                                  aria-label={`Complete ${task.title}`}
                                  className={`mt-0.5 w-4 h-4 rounded-sm border-2 shrink-0 flex items-center justify-center ${ringColor}`}
                                >
                                  {task.status === 'completed' && (
                                    <Check className="w-3 h-3" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {task.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    {folderTitle}
                                    {task.due ? ` · ${formatDueYmd(task.due)}` : ''}
                                  </p>
                                </div>
                              </div>

                              {isFocusedRow ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-medium shrink-0 ${
                                    isRunning
                                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-blue-600 text-white'
                                  }`}
                                >
                                  {isRunning && (
                                    <span
                                      className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="font-mono tabular-nums">
                                    {isRunning ? 'Focusing' : 'Focused'} ·{' '}
                                    {formatHMS(displaySeconds)}
                                  </span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSelectOrStartFocusItem(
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
                                  className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-md text-xs font-medium text-blue-500 hover:bg-blue-500/12 shrink-0 transition-colors"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Focus</span>
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  <QuickHabitsCard
                    habits={habits}
                    habitsCalendarLabel={habitsCalendarLabel}
                    onToggleHabitToday={handleToggleHabitDate}
                    onToggleHabitSlot={handleToggleHabitSlot}
                    onLogHabitValue={handleLogHabitValue}
                    onQuickAddHabit={handleCreateHabit}
                    onOpenHabitsTab={() => setActiveTab('habits')}
                  />
                </div>

                <div className="xl:col-span-6">
                  <DailyTimeline
                    events={upcomingOnlyEvents}
                    hiddenCalendarIds={hiddenCalendarIds}
                    folders={combinedFolders}
                    habits={habits}
                    activeFocusId={activeFocusItem?.id ?? null}
                    isTimerRunning={isRunning}
                    liveTimerSeconds={displaySeconds}
                    isGoogleConnected={hasValidToken}
                    isLoadingEvents={isLoadingEvents}
                    isOnline={isOnline}
                    onRefresh={refreshEventsOnly}
                    onStartFocusItem={(item) => handleSelectOrStartFocusItem(item, true)}
                    onEditEvent={(ev) => {
                      setEditingCalendarEvent(ev);
                      setSlotStartDate(null);
                      setEventModalOpen(true);
                    }}
                    onPinCountdown={(ev) => handlePinCalendarEvent(ev, 'indigo')}
                    onToggleHabitDate={handleToggleHabitDate}
                    onToggleHabitSlot={handleToggleHabitSlot}
                  />
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: TASKS WORKSPACE (List / Eisenhower Matrix / Kanban / Timeline / Trash) */}
          {activeTab === 'tasks' && (
            <ProjectFolders
              folderGroups={folderGroups}
              folders={combinedFolders}
              trashedTasks={trashedTasks}
              events={calendarEvents}
              hiddenCalendarIds={hiddenCalendarIds}
              activeFilter={sidebarFilter}
              taskViewMode={taskViewMode}
              activeFocusId={activeFocusItem?.id ?? null}
              isTimerRunning={isRunning}
              elapsedTimerSeconds={elapsedSeconds}
              liveTimerSeconds={displaySeconds}
              expandedFolderIds={expandedFolderIds}
              isGoogleConnected={hasValidToken}
              isOnline={isOnline}
              isSyncingTasks={isSyncingTasks}
              lastSyncedAt={lastTasksSync}
              syncError={tasksSyncError}
              onChangeTaskViewMode={setTaskViewMode}
              onToggleFolder={handleToggleFolder}
              onSyncNow={() => syncGoogleTasks()}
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
              onSelectFocusItem={(item, autoStart) =>
                handleSelectOrStartFocusItem(item, autoStart)
              }
              onAddTask={handleAddTask}
              onToggleComplete={handleToggleComplete}
              onUpdateTask={handleUpdateTask}
              onMoveTask={handleMoveTask}
              onTrashTask={handleTrashTask}
              onRestoreTask={handleRestoreTask}
              onPermanentDeleteTask={handlePermanentDeleteTask}
              onEmptyTrash={() => setShowEmptyTrashConfirm(true)}
            />
          )}

          {/* VIEW 3: FOCUS TIMER STUDIO */}
          {activeTab === 'timer' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-6">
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
                  isRunning={isRunning}
                  isSaving={isSavingSession}
                  todaySeconds={todaySeconds}
                  todaySessionCount={todaySessionCount}
                  targetCalendarLabel={targetCalendarLabel}
                  autoLogSessionsToCalendar={autoLogSessionsToCalendar}
                  isCalendarConnected={hasValidToken}
                  isOnline={isOnline}
                  statusBanner={statusBanner}
                  onChangeMode={handleChangeTimerMode}
                  onUpdatePomodoroSettings={setPomodoroSettings}
                  onSetCountdownDuration={setCountdownTargetSeconds}
                  onSkipPomodoroPhase={handleSkipPomodoroPhase}
                  onStart={handleStart}
                  onPause={handlePause}
                  onStop={handleStop}
                  onDiscard={handleDiscard}
                  onLogSessionFromBanner={handleSyncSingleSession}
                  onReconnectGoogle={handleReconnectGoogle}
                  onDismissBanner={() => setStatusBanner(null)}
                />

                <SessionHistory
                  sessions={sessions}
                  isCalendarConnected={hasValidToken}
                  isOnline={isOnline}
                  syncingSessionId={syncingSessionId}
                  isSyncingAll={isSyncingAll}
                  onSyncSession={handleSyncSingleSession}
                  onSyncAllPending={handleSyncAllPending}
                  onDeleteSession={handleDeleteSession}
                />
              </div>

              <div className="lg:col-span-5 space-y-6">
                <CalendarSettings
                  isConnected={hasValidToken}
                  userEmail={user?.email ?? null}
                  isLoggingIn={isLoggingIn}
                  isLoadingCalendars={isLoadingCalendars}
                  calendarLoadError={calendarLoadError}
                  calendars={writableCalendars}
                  selectedCalendarId={selectedCalendarId}
                  autoLogSessionsToCalendar={autoLogSessionsToCalendar}
                  isOnline={isOnline}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onSelectCalendar={setSelectedCalendarId}
                  onToggleAutoLogSessions={setAutoLogSessionsToCalendar}
                  onRefreshCalendars={() => loadCalendarsAndEvents()}
                />

                <DailyTimeline
                  events={upcomingOnlyEvents}
                  hiddenCalendarIds={hiddenCalendarIds}
                  folders={combinedFolders}
                  habits={habits}
                  activeFocusId={activeFocusItem?.id ?? null}
                  isTimerRunning={isRunning}
                  liveTimerSeconds={displaySeconds}
                  isGoogleConnected={hasValidToken}
                  isLoadingEvents={isLoadingEvents}
                  isOnline={isOnline}
                  onRefresh={refreshEventsOnly}
                  onStartFocusItem={(item) => handleSelectOrStartFocusItem(item, true)}
                  onEditEvent={(ev) => {
                    setEditingCalendarEvent(ev);
                    setSlotStartDate(null);
                    setEventModalOpen(true);
                  }}
                  onPinCountdown={(ev) => handlePinCalendarEvent(ev, 'indigo')}
                  onToggleHabitDate={handleToggleHabitDate}
                  onToggleHabitSlot={handleToggleHabitSlot}
                />
              </div>
            </div>
          )}

          {/* VIEW 4: DOT-MATRIX HABIT TRACKER */}
          {activeTab === 'habits' && (
            <HabitsView
              habits={habits}
              folders={combinedFolders}
              habitsCalendarId={habitsCalendarId}
              habitsCalendarLabel={habitsCalendarLabel}
              isGoogleConnected={hasValidToken}
              isOnline={isOnline}
              isSyncingHabits={isSyncingHabits}
              subView={habitSubView}
              onChangeSubView={setHabitSubView}
              onToggleHabitDate={handleToggleHabitDate}
              onToggleHabitSlot={handleToggleHabitSlot}
              onLogHabitValue={handleLogHabitValue}
              onToggleTaskComplete={handleToggleComplete}
              onSelectFocusItem={(item, autoStart) =>
                handleSelectOrStartFocusItem(item, autoStart)
              }
              onCreateHabit={handleCreateHabit}
              onUpdateHabit={handleUpdateHabit}
              onDeleteHabit={handleDeleteHabit}
              onSyncPendingHabits={handleSyncPendingHabits}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {/* VIEW 5: EVENT COUNTDOWNS */}
          {activeTab === 'countdowns' && (
            <EventCountdowns
              countdowns={countdowns}
              upcomingEvents={upcomingOnlyEvents}
              writableCalendars={writableCalendars}
              isGoogleConnected={hasValidToken}
              isOnline={isOnline}
              variant="full"
              onAddNewCountdown={handleAddNewCountdown}
              onPinCalendarEvent={handlePinCalendarEvent}
              onUnpinCountdown={handleUnpinCountdown}
              onReorderCountdown={handleReorderCountdown}
              onStartFocusFromCountdown={(item) => {
                handleSelectOrStartFocusItem(item, true);
                setActiveTab('timer');
              }}
            />
          )}

          {/* VIEW 6: FULL MULTI-VIEW CALENDAR (with Drag-and-Drop Rescheduling) */}
          {activeTab === 'calendar' && (
            <FullCalendarView
              calendars={calendars}
              hiddenCalendarIds={hiddenCalendarIds}
              events={calendarEvents}
              folders={combinedFolders}
              habits={habits}
              viewMode={calendarViewMode}
              anchorDate={calendarAnchorDate}
              isGoogleConnected={hasValidToken}
              isLoadingEvents={isLoadingEvents}
              isOnline={isOnline}
              onChangeViewMode={setCalendarViewMode}
              onChangeAnchorDate={setCalendarAnchorDate}
              onToggleCalendarVisibility={handleToggleCalendarVisibility}
              onRefreshEvents={refreshEventsOnly}
              onSelectEvent={(ev) => {
                setEditingCalendarEvent(ev);
                setSlotStartDate(null);
                setEventModalOpen(true);
              }}
              onCreateFromSlot={(slotDate) => {
                setEditingCalendarEvent(null);
                setSlotStartDate(slotDate);
                setEventModalOpen(true);
              }}
              onSelectTaskForFocus={(task, folderTitle) => {
                handleSelectOrStartFocusItem(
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
                    googleTaskListId: task.source === 'google' ? task.listId : undefined,
                    googleTaskId: task.source === 'google' ? task.id : undefined,
                  },
                  true,
                );
                setActiveTab('timer');
              }}
              onRescheduleEvent={handleRescheduleCalendarEvent}
              onRescheduleTaskDue={handleRescheduleTaskDue}
              onToggleHabitDate={handleToggleHabitDate}
              onToggleHabitSlot={handleToggleHabitSlot}
              onOpenHabitsTab={() => setActiveTab('habits')}
            />
          )}

          {/* VIEW 7: COMBINED ANALYTICS & SUMMARY */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <AnalyticsView
                sessions={sessions}
                folders={combinedFolders}
                habits={habits}
              />

              <SessionHistory
                sessions={sessions}
                isCalendarConnected={hasValidToken}
                isOnline={isOnline}
                syncingSessionId={syncingSessionId}
                isSyncingAll={isSyncingAll}
                onSyncSession={handleSyncSingleSession}
                onSyncAllPending={handleSyncAllPending}
                onDeleteSession={handleDeleteSession}
              />
            </div>
          )}

          {/* VIEW 8: SETTINGS */}
          {activeTab === 'settings' && (
            <SettingsView
              theme={theme}
              onChangeTheme={setTheme}
              isConnected={hasValidToken}
              userEmail={user?.email ?? null}
              isLoggingIn={isLoggingIn}
              isLoadingCalendars={isLoadingCalendars}
              calendarLoadError={calendarLoadError}
              calendars={writableCalendars}
              selectedCalendarId={selectedCalendarId}
              habitsCalendarId={habitsCalendarId}
              autoLogSessionsToCalendar={autoLogSessionsToCalendar}
              pomodoroSettings={pomodoroSettings}
              isOnline={isOnline}
              localFolderState={localFolderState}
              isLocalFolderBusy={isLocalFolderBusy}
              localFolderMessage={localFolderMessage}
              onConnectDocumentsFolder={handleConnectDocumentsFolder}
              onSyncDocumentsFolderNow={handleSyncDocumentsFolderNow}
              onRestoreDocumentsFolder={handleRestoreDocumentsFolder}
              onDisconnectDocumentsFolder={handleDisconnectDocumentsFolder}
              onExportBackupFile={handleExportBackupFile}
              onImportBackupFile={handleImportBackupFile}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onSelectCalendar={setSelectedCalendarId}
              onSelectHabitsCalendar={setHabitsCalendarId}
              onToggleAutoLogSessions={setAutoLogSessionsToCalendar}
              onUpdatePomodoroSettings={setPomodoroSettings}
              onRefreshCalendars={() => loadCalendarsAndEvents()}
            />
          )}
        </main>
      </div>

      {/* Two-Way Calendar Event Edit / Slot Creation Modal */}
      <CalendarEventModal
        isOpen={eventModalOpen}
        editingEvent={editingCalendarEvent}
        initialSlotStart={slotStartDate}
        writableCalendars={writableCalendars}
        folders={combinedFolders}
        isGoogleConnected={hasValidToken}
        isOnline={isOnline}
        onClose={() => setEventModalOpen(false)}
        onSaveEvent={handleSaveCalendarEvent}
        onDeleteEvent={handleDeleteCalendarEvent}
        onCreateTaskFromSlot={handleAddTask}
        onStartFocusFromEvent={(ev) => {
          handleSelectOrStartFocusItem(
            {
              id: `calendar-event:${ev.id}`,
              title: ev.summary,
              projectLabel: ev.calendarName,
              source: 'calendar-event',
              calendarEventId: ev.id,
            },
            true,
          );
          setActiveTab('timer');
        }}
        onPinEventAsCountdown={(ev) => handlePinCalendarEvent(ev, 'indigo')}
      />

      {/* Switch Active Timer Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingSwitchItem)}
        title={`Switch timer to "${pendingSwitchItem?.title}"?`}
        description="You currently have an active timer session. Save its elapsed time before starting the new item, or discard it."
        confirmLabel="Save & Start New"
        secondaryLabel="Discard & Start New"
        variant="primary"
        isBusy={isSavingSession}
        onConfirm={handleConfirmSaveAndSwitch}
        onSecondary={handleConfirmDiscardAndSwitch}
        onCancel={() => setPendingSwitchItem(null)}
      />

      {/* Empty Trash Confirmation Modal */}
      <ConfirmModal
        isOpen={showEmptyTrashConfirm}
        title="Empty Trash?"
        description={`Permanently delete ${trashedTasks.length} ${
          trashedTasks.length === 1 ? 'task' : 'tasks'
        } from Trash? This cannot be undone.`}
        confirmLabel="Empty Trash"
        variant="danger"
        onConfirm={() => {
          setTrashedTasks([]);
          setShowEmptyTrashConfirm(false);
        }}
        onCancel={() => setShowEmptyTrashConfirm(false)}
      />

      {/* Planned vs Actual Google Calendar Habit Sync Time Modal */}
      <HabitSyncTimeModal
        prompt={pendingHabitSyncPrompt}
        calendarLabel={habitsCalendarLabel || 'Google Calendar'}
        isBusy={isSyncingHabits}
        onChooseTimeMode={handleChooseHabitSyncTimeMode}
        onSkip={() => setPendingHabitSyncPrompt(null)}
      />

      {/* Global Sync Status Toast (visible outside Focus Timer tab) */}
      {statusBanner && activeTab !== 'timer' && (
        <div
          role="status"
          className={`fixed left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-md rounded-xl border bg-white dark:bg-[#171A21] text-slate-900 dark:text-slate-100 px-4 py-3 shadow-2xl flex items-start gap-3 transition-all ${
            focusBarVisible ? (focusBarMinimized ? 'bottom-20' : 'bottom-24') : 'bottom-4'
          } ${
            statusBanner.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-500/30'
              : statusBanner.type === 'error'
                ? 'border-rose-200 dark:border-rose-500/30'
                : statusBanner.type === 'warning'
                  ? 'border-amber-200 dark:border-amber-500/30'
                  : 'border-slate-200/80 dark:border-white/[0.08]'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          ) : statusBanner.type === 'warning' ? (
            <CloudOff className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                statusBanner.type === 'error' ? 'text-rose-500' : 'text-blue-500'
              }`}
            />
          )}
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold">{statusBanner.title}</p>
            {statusBanner.detail && (
              <p className="mt-0.5 text-slate-600 dark:text-slate-400 break-words">
                {statusBanner.detail}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {statusBanner.actionLabel && statusBanner.actionSessionId && (
                <button
                  type="button"
                  onClick={() => handleSyncSingleSession(statusBanner.actionSessionId!)}
                  className="font-semibold text-blue-600 dark:text-blue-400 underline hover:opacity-80"
                >
                  {statusBanner.actionLabel}
                </button>
              )}
              {statusBanner.requiresReconnect && (
                <button
                  type="button"
                  onClick={handleReconnectGoogle}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                >
                  Reconnect Google Calendar
                </button>
              )}
              {statusBanner.linkUrl && (
                <a
                  href={statusBanner.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 underline hover:opacity-80"
                >
                  <span>{statusBanner.linkLabel || 'View event'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Offline Indicator */}
      <OfflineIndicator variant="floating" offsetBottom={focusBarVisible} />

      {/* Persistent Bottom Active Focus Bar */}
      <ActiveFocusBar
        visible={focusBarVisible}
        isMinimized={focusBarMinimized}
        activeItem={activeFocusItem}
        mode={timerMode}
        pomodoroPhase={pomodoroPhase}
        pomodoroCycle={pomodoroCycle}
        cyclesBeforeLongBreak={pomodoroSettings.cyclesBeforeLongBreak}
        countdownTargetSeconds={countdownTargetSeconds}
        displaySeconds={displaySeconds}
        elapsedSeconds={elapsedSeconds}
        isRunning={isRunning}
        isSaving={isSavingSession}
        onToggleMinimize={() => setFocusBarMinimized((m) => !m)}
        onChangeMode={handleChangeTimerMode}
        onSetCountdownDuration={setCountdownTargetSeconds}
        onStart={handleStart}
        onPause={handlePause}
        onStop={handleStop}
        onDiscard={handleDiscard}
        onSkipPomodoroPhase={handleSkipPomodoroPhase}
        onOpenTimerTab={() => setActiveTab('timer')}
        onCloseBar={() => {
          setFocusBarVisible(false);
          setFocusBarMinimized(false);
        }}
      />
    </div>
  );
}
