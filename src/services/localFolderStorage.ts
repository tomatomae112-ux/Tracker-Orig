import {
  EventCountdown,
  FolderGroup,
  PomodoroSettings,
  ProcrastinationEntry,
  ProjectFolder,
  ProjectTask,
  RecordIdCounters,
  SessionRecord,
  ThemeMode,
  TimerMode,
  Habit,
  EisenhowerQuadrant,
  KanbanStage,
  PriorityLevel,
  UpcomingCalendarEvent,
} from '../types';

export interface GoogleTaskLocalMeta {
  priority?: PriorityLevel;
  quadrant?: EisenhowerQuadrant;
  kanbanStage?: KanbanStage;
  tags?: string[];
}

export interface CadenceWorkspaceSnapshot {
  version: number;
  app: 'Cadence' | 'Candence';
  exportedAt: string;
  theme: ThemeMode;
  folderGroups: FolderGroup[];
  projectOrder: string[];
  localFolders: ProjectFolder[];
  cachedGoogleFolders?: ProjectFolder[];
  trashedTasks: ProjectTask[];
  expandedFolderIds: Record<string, boolean>;
  habits: Habit[];
  countdowns: EventCountdown[];
  sessions: SessionRecord[];
  calendarEvents?: UpcomingCalendarEvent[];
  procrastinations?: ProcrastinationEntry[];
  customCategories?: string[];
  recordIdCounters?: RecordIdCounters;
  pomodoroSettings: PomodoroSettings;
  timerMode: TimerMode;
  countdownTargetSeconds: number;
  autoLogSessionsToCalendar?: boolean;
  selectedCalendarId?: string;
  habitsCalendarId?: string;
  hiddenCalendarIds?: Record<string, boolean>;
  googleTaskMeta?: Record<string, GoogleTaskLocalMeta>;
}

export type LocalFolderStatus =
  | 'unsupported'
  | 'disconnected'
  | 'connected'
  | 'needs-permission';

export interface LocalFolderStateInfo {
  isSupported: boolean;
  status: LocalFolderStatus;
  folderLabel: string | null;
  lastSyncedAt: string | null;
}

interface FsWritableStream {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface FsFileHandle {
  getFile: () => Promise<File>;
  createWritable: () => Promise<FsWritableStream>;
}

interface FsDirectoryHandle {
  name: string;
  kind: 'directory';
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FsDirectoryHandle>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FsFileHandle>;
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

interface WindowWithDirPicker extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  }) => Promise<FsDirectoryHandle>;
}

const DB_NAME = 'cadence-offline-db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_SNAPSHOT = 'snapshots';
const HANDLE_KEY = 'documents-folder-handle';
const ROOT_NAME_KEY = 'documents-root-name';
const LAST_SYNC_KEY = 'documents-last-sync';
const LATEST_SNAPSHOT_KEY = 'latest-workspace';
const APP_SUBFOLDER_NAME = 'Cadence';

export function isDirectoryPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as WindowWithDirPicker).showDirectoryPicker === 'function'
  );
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
      if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) {
        db.createObjectStore(STORE_SNAPSHOT);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore storage write failures
  }
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
}

export async function saveOfflineWorkspaceSnapshot(
  snapshot: CadenceWorkspaceSnapshot,
): Promise<void> {
  await idbSet(STORE_SNAPSHOT, LATEST_SNAPSHOT_KEY, snapshot);
}

export async function loadOfflineWorkspaceSnapshot(): Promise<CadenceWorkspaceSnapshot | null> {
  return idbGet<CadenceWorkspaceSnapshot>(STORE_SNAPSHOT, LATEST_SNAPSHOT_KEY);
}

async function resolveCadenceSubfolder(
  pickedHandle: FsDirectoryHandle,
): Promise<FsDirectoryHandle> {
  if (pickedHandle.name.toLowerCase() === APP_SUBFOLDER_NAME.toLowerCase()) {
    return pickedHandle;
  }
  return pickedHandle.getDirectoryHandle(APP_SUBFOLDER_NAME, { create: true });
}

async function writeTextFile(
  dir: FsDirectoryHandle,
  fileName: string,
  content: string,
): Promise<void> {
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

async function writeWorkspaceFiles(
  pickedHandle: FsDirectoryHandle,
  snapshot: CadenceWorkspaceSnapshot,
): Promise<string> {
  const appDir = await resolveCadenceSubfolder(pickedHandle);
  const nowIso = new Date().toISOString();

  const readmeContent = [
    'Cadence — Local Workspace Storage',
    '==================================',
    '',
    'This folder is managed by the Cadence web app to keep an offline-first',
    'local copy of your projects, tasks, habits, countdowns, and focus sessions.',
    '',
    'Files inside this folder:',
    '- cadence-workspace.json : Complete workspace snapshot (used for restoring)',
    '- tasks.json             : Folders, projects, tasks, and trash',
    '- habits.json            : Habits, routines, and daily completion logs',
    '- sessions.json          : Focus timer session history',
    '- countdowns.json        : Event countdowns',
    '',
    `Last synced: ${nowIso}`,
    '',
  ].join('\n');

  await Promise.all([
    writeTextFile(appDir, 'README.txt', readmeContent),
    writeTextFile(
      appDir,
      'cadence-workspace.json',
      JSON.stringify({ ...snapshot, exportedAt: nowIso }, null, 2),
    ),
    writeTextFile(
      appDir,
      'tasks.json',
      JSON.stringify(
        {
          updatedAt: nowIso,
          folderGroups: snapshot.folderGroups,
          localFolders: snapshot.localFolders,
          cachedGoogleFolders: snapshot.cachedGoogleFolders,
          trashedTasks: snapshot.trashedTasks,
        },
        null,
        2,
      ),
    ),
    writeTextFile(
      appDir,
      'habits.json',
      JSON.stringify({ updatedAt: nowIso, habits: snapshot.habits }, null, 2),
    ),
    writeTextFile(
      appDir,
      'sessions.json',
      JSON.stringify({ updatedAt: nowIso, sessions: snapshot.sessions }, null, 2),
    ),
    writeTextFile(
      appDir,
      'countdowns.json',
      JSON.stringify({ updatedAt: nowIso, countdowns: snapshot.countdowns }, null, 2),
    ),
    writeTextFile(
      appDir,
      'procrastinations.json',
      JSON.stringify({ updatedAt: nowIso, procrastinations: snapshot.procrastinations ?? [] }, null, 2),
    ),
    writeTextFile(
      appDir,
      'calendar.json',
      JSON.stringify({ updatedAt: nowIso, calendarEvents: snapshot.calendarEvents ?? [] }, null, 2),
    ),
  ]);

  await idbSet(STORE_META, LAST_SYNC_KEY, nowIso);
  return nowIso;
}

function buildFolderLabel(pickedName: string): string {
  if (pickedName.toLowerCase() === APP_SUBFOLDER_NAME.toLowerCase()) {
    return pickedName;
  }
  return `${pickedName}/${APP_SUBFOLDER_NAME}`;
}

export async function getSavedLocalFolderState(): Promise<LocalFolderStateInfo> {
  const supported = isDirectoryPickerSupported();
  const handle = await idbGet<FsDirectoryHandle>(STORE_META, HANDLE_KEY);
  const rootName = await idbGet<string>(STORE_META, ROOT_NAME_KEY);
  const lastSyncedAt = await idbGet<string>(STORE_META, LAST_SYNC_KEY);

  if (!supported) {
    return {
      isSupported: false,
      status: 'unsupported',
      folderLabel: null,
      lastSyncedAt: lastSyncedAt ?? null,
    };
  }

  if (!handle) {
    return {
      isSupported: true,
      status: 'disconnected',
      folderLabel: null,
      lastSyncedAt: lastSyncedAt ?? null,
    };
  }

  let status: LocalFolderStatus = 'needs-permission';
  try {
    const perm = handle.queryPermission
      ? await handle.queryPermission({ mode: 'readwrite' })
      : 'granted';
    status = perm === 'granted' ? 'connected' : 'needs-permission';
  } catch {
    status = 'needs-permission';
  }

  return {
    isSupported: true,
    status,
    folderLabel: buildFolderLabel(rootName || handle.name || 'Documents'),
    lastSyncedAt: lastSyncedAt ?? null,
  };
}

export async function connectDocumentsAppFolder(
  snapshot: CadenceWorkspaceSnapshot,
): Promise<LocalFolderStateInfo> {
  const picker = (window as WindowWithDirPicker).showDirectoryPicker;
  if (!picker) {
    throw new Error('Your browser does not support direct Documents folder access.');
  }

  const pickedHandle = await picker({
    id: 'cadence-documents',
    mode: 'readwrite',
    startIn: 'documents',
  });

  if (pickedHandle.requestPermission) {
    const perm = await pickedHandle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      throw new Error('Write permission to the selected folder was declined.');
    }
  }

  const lastSyncedAt = await writeWorkspaceFiles(pickedHandle, snapshot);
  await idbSet(STORE_META, HANDLE_KEY, pickedHandle);
  await idbSet(STORE_META, ROOT_NAME_KEY, pickedHandle.name);

  return {
    isSupported: true,
    status: 'connected',
    folderLabel: buildFolderLabel(pickedHandle.name),
    lastSyncedAt,
  };
}

export async function syncSnapshotToLocalFolder(
  snapshot: CadenceWorkspaceSnapshot,
  requestPrompt = false,
): Promise<LocalFolderStateInfo> {
  const handle = await idbGet<FsDirectoryHandle>(STORE_META, HANDLE_KEY);
  if (!handle) {
    return getSavedLocalFolderState();
  }

  let perm: PermissionState = 'granted';
  if (handle.queryPermission) {
    perm = await handle.queryPermission({ mode: 'readwrite' });
  }
  if (perm !== 'granted' && requestPrompt && handle.requestPermission) {
    perm = await handle.requestPermission({ mode: 'readwrite' });
  }

  if (perm !== 'granted') {
    return {
      isSupported: isDirectoryPickerSupported(),
      status: 'needs-permission',
      folderLabel: buildFolderLabel(handle.name),
      lastSyncedAt: await idbGet<string>(STORE_META, LAST_SYNC_KEY),
    };
  }

  const lastSyncedAt = await writeWorkspaceFiles(handle, snapshot);
  return {
    isSupported: isDirectoryPickerSupported(),
    status: 'connected',
    folderLabel: buildFolderLabel(handle.name),
    lastSyncedAt,
  };
}

export async function restoreSnapshotFromLocalFolder(): Promise<CadenceWorkspaceSnapshot> {
  const handle = await idbGet<FsDirectoryHandle>(STORE_META, HANDLE_KEY);
  if (!handle) {
    throw new Error('No Documents/Cadence folder is linked yet.');
  }

  if (handle.queryPermission && handle.requestPermission) {
    let perm = await handle.queryPermission({ mode: 'read' });
    if (perm !== 'granted') {
      perm = await handle.requestPermission({ mode: 'read' });
    }
    if (perm !== 'granted') {
      throw new Error('Permission to read the Documents/Cadence folder was not granted.');
    }
  }

  const appDir = await resolveCadenceSubfolder(handle);
  const fileHandle = await appDir.getFileHandle('cadence-workspace.json', { create: false });
  const file = await fileHandle.getFile();
  const raw = await file.text();
  const parsed = JSON.parse(raw) as Partial<CadenceWorkspaceSnapshot>;
  if (
    !parsed ||
    (parsed.app !== 'Cadence' && parsed.app !== 'Candence') ||
    !Array.isArray(parsed.localFolders)
  ) {
    throw new Error('The file cadence-workspace.json in this folder is not a valid Candence backup.');
  }
  return parsed as CadenceWorkspaceSnapshot;
}

export async function disconnectLocalFolder(): Promise<void> {
  await idbDelete(STORE_META, HANDLE_KEY);
  await idbDelete(STORE_META, ROOT_NAME_KEY);
  await idbDelete(STORE_META, LAST_SYNC_KEY);
}

export function downloadWorkspaceBackup(snapshot: CadenceWorkspaceSnapshot): void {
  const datePart = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cadence-workspace-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function parseWorkspaceBackupFile(
  file: File,
): Promise<CadenceWorkspaceSnapshot> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<CadenceWorkspaceSnapshot>;
  if (
    !parsed ||
    (parsed.app !== 'Cadence' && parsed.app !== 'Candence') ||
    !Array.isArray(parsed.localFolders)
  ) {
    throw new Error('Selected file is not a valid Candence workspace backup.');
  }
  return parsed as CadenceWorkspaceSnapshot;
}
