import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Columns3,
  CornerDownRight,
  Flag,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  Grid2X2,
  Hash,
  Hourglass,
  IndentDecrease,
  IndentIncrease,
  ListTodo,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  CountdownAccent,
  EisenhowerQuadrant,
  FocusItem,
  FolderGroup,
  KanbanStage,
  PriorityLevel,
  ProjectFolder,
  ProjectTask,
  SidebarFilter,
  TaskWorkspaceView,
  UpcomingCalendarEvent,
} from '../types';
import {
  formatClockTime12h,
  formatDueYmd,
  formatHMS,
  getLocalOffsetYmd,
  getLocalTodayYmd,
  useEscapeKey,
} from '../utils/time';
import { ConfirmModal } from './ConfirmModal';
import { EisenhowerMatrix } from './EisenhowerMatrix';
import { KanbanBoard } from './KanbanBoard';
import { TaskTimelineView } from './TaskTimelineView';

interface ProjectFoldersProps {
  folderGroups: FolderGroup[];
  folders: ProjectFolder[];
  trashedTasks: ProjectTask[];
  events: UpcomingCalendarEvent[];
  hiddenCalendarIds: Record<string, boolean>;
  activeFilter: SidebarFilter;
  taskViewMode: TaskWorkspaceView;
  activeFocusId: string | null;
  isTimerRunning: boolean;
  elapsedTimerSeconds: number;
  liveTimerSeconds: number;
  expandedFolderIds: Record<string, boolean>;
  categories?: string[];
  onChangeTaskViewMode: (mode: TaskWorkspaceView) => void;
  onToggleFolder: (folderId: string) => void;
  onCreateFolderGroup: (name: string, accent: CountdownAccent) => void;
  onRenameFolderGroup: (groupId: string, newName: string) => void;
  onDeleteFolderGroup: (groupId: string) => void;
  onCreateProject: (title: string, targetGroupId?: string) => Promise<void>;
  onRenameProject: (projectId: string, newTitle: string) => Promise<void>;
  onMoveProjectToGroup: (projectId: string, targetGroupId: string | null) => void;
  onDropTaskToProject: (taskId: string, fromListId: string, toListId: string) => Promise<void>;
  onPlaceTask: (params: {
    taskId: string;
    fromListId: string;
    targetListId: string;
    targetParentId?: string;
    previousTaskId?: string;
  }) => Promise<void>;
  onMoveQuadrant: (task: ProjectTask, quadrant: EisenhowerQuadrant) => Promise<void>;
  onMoveKanbanStage: (task: ProjectTask, stage: KanbanStage) => Promise<void>;
  onRescheduleTaskDue: (task: ProjectTask, dueYmd?: string) => Promise<void>;
  onSelectFocusItem: (item: FocusItem, autoStart?: boolean) => void;
  onPinTaskAsCountdown?: (task: ProjectTask, folderTitle: string) => void;
  onAddTask: (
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
  ) => Promise<void>;
  onToggleComplete: (task: ProjectTask) => Promise<void>;
  onUpdateTask: (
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
  ) => Promise<void>;
  onMoveTask: (task: ProjectTask, direction: 'up' | 'down') => Promise<void>;
  onTrashTask: (task: ProjectTask) => Promise<void>;
  onRestoreTask: (task: ProjectTask) => Promise<void>;
  onPermanentDeleteTask: (task: ProjectTask) => Promise<void>;
  onEmptyTrash: () => void;
}

const CHECKBOX_RING: Record<PriorityLevel, string> = {
  high: 'border-rose-500 hover:bg-rose-500/15',
  medium: 'border-amber-500 hover:bg-amber-500/15',
  low: 'border-blue-500 hover:bg-blue-500/15',
  none: 'border-slate-300 dark:border-zinc-600 hover:border-blue-500',
};

const CHECKBOX_DONE: Record<PriorityLevel, string> = {
  high: 'bg-rose-500 border-rose-500 text-white',
  medium: 'bg-amber-500 border-amber-500 text-white',
  low: 'bg-blue-500 border-blue-500 text-white',
  none: 'bg-emerald-600 border-emerald-600 text-white',
};

const PRIORITY_TEXT: Record<PriorityLevel, string> = {
  high: 'text-rose-400',
  medium: 'text-amber-400',
  low: 'text-blue-400',
  none: 'text-slate-400 dark:text-zinc-500',
};

const GROUP_ACCENT_ICON: Record<CountdownAccent, string> = {
  indigo: 'text-indigo-400',
  blue: 'text-blue-400',
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  violet: 'text-violet-400',
};

function parseTagsString(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(/[\s,]+/)
        .map((s) => s.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export const ProjectFolders: React.FC<ProjectFoldersProps> = ({
  folderGroups,
  folders,
  trashedTasks,
  events,
  hiddenCalendarIds,
  activeFilter,
  taskViewMode,
  activeFocusId,
  isTimerRunning,
  elapsedTimerSeconds,
  liveTimerSeconds,
  expandedFolderIds,
  categories = ['Work', 'Study', 'Health', 'Personal', 'Finance', 'Errands', 'Creative', 'Admin'],
  onChangeTaskViewMode,
  onToggleFolder,
  onCreateFolderGroup,
  onRenameFolderGroup,
  onDeleteFolderGroup,
  onCreateProject,
  onRenameProject,
  onMoveProjectToGroup,
  onDropTaskToProject,
  onPlaceTask,
  onMoveQuadrant,
  onMoveKanbanStage,
  onRescheduleTaskDue,
  onSelectFocusItem,
  onPinTaskAsCountdown,
  onAddTask,
  onToggleComplete,
  onUpdateTask,
  onMoveTask,
  onTrashTask,
  onRestoreTask,
  onPermanentDeleteTask,
  onEmptyTrash,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newFolderId, setNewFolderId] = useState<string>('');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('none');
  const [newPlannedDate, setNewPlannedDate] = useState('');
  const [newPlannedTime, setNewPlannedTime] = useState('');
  const [newPlannedDuration, setNewPlannedDuration] = useState('');
  const [newDue, setNewDue] = useState('');
  const [newTagsInput, setNewTagsInput] = useState('');
  const [openQuickOption, setOpenQuickOption] = useState<
    'none' | 'project' | 'priority' | 'plan' | 'due' | 'tags'
  >('none');
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Create Folder / Project inline bars
  const [createPanel, setCreatePanel] = useState<'none' | 'group' | 'project'>('none');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupAccent, setNewGroupAccent] = useState<CountdownAccent>('indigo');
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectGroupId, setNewProjectGroupId] = useState<string>('');
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  // Inline rename states
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [deletingGroup, setDeletingGroup] = useState<FolderGroup | null>(null);

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectTitle, setEditingProjectTitle] = useState('');
  const [isSavingProjectRename, setIsSavingProjectRename] = useState(false);

  // Subtask inline composer & per-task subtask expansion
  const [subtaskParentId, setSubtaskParentId] = useState<string | null>(null);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [subtaskPriority, setSubtaskPriority] = useState<PriorityLevel>('none');
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [collapsedSubtasksForTask, setCollapsedSubtasksForTask] = useState<
    Record<string, boolean>
  >({});

  // Collapsible Completed section & Folders
  const [showCompletedMap, setShowCompletedMap] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Compact three-dots row action menu (prevents cramping on phones/narrow panes)
  const [taskMenuState, setTaskMenuState] = useState<{
    task: ProjectTask;
    rectTop: number;
    rectBottom: number;
    rectRight: number;
    isSubtask: boolean;
    hasSubtasks: boolean;
    prevTopTask?: ProjectTask;
    prevParentLastSub?: ProjectTask;
    parentTaskId?: string;
    canMoveUp: boolean;
    canMoveDown: boolean;
  } | null>(null);
  useEscapeKey(Boolean(taskMenuState), () => setTaskMenuState(null));

  // Drag-and-drop highlight & Google Tasks style insertion indicator states
  const [draggingTask, setDraggingTask] = useState<{
    id: string;
    listId: string;
    parentId?: string;
    hasSubtasks: boolean;
  } | null>(null);
  const [dropPreview, setDropPreview] = useState<{
    targetTaskId: string;
    action: 'before' | 'after' | 'indent' | 'unindent';
    targetListId: string;
    targetParentId?: string;
    previousTaskId?: string;
  } | null>(null);
  const [dragOverProjectId, setDragOverProjectId] = useState<string | null>(null);

  // Edit Task Modal
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editFolderId, setEditFolderId] = useState('');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('none');
  const [editPlannedDate, setEditPlannedDate] = useState('');
  const [editPlannedTime, setEditPlannedTime] = useState('');
  const [editPlannedDuration, setEditPlannedDuration] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCategory, setEditCategory] = useState(categories[0] || 'Work');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Permanent delete confirm
  const [deletingTask, setDeletingTask] = useState<ProjectTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEscapeKey(Boolean(editingTask), () => {
    if (!isSavingEdit) setEditingTask(null);
  });

  const todayYmd = getLocalTodayYmd();
  const tomorrowYmd = getLocalOffsetYmd(1);
  const next7Ymd = getLocalOffsetYmd(7);

  const assignedProjectIds = useMemo(
    () => new Set(folderGroups.flatMap((g) => g.projectIds)),
    [folderGroups],
  );

  const projectGroupLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of folderGroups) {
      for (const pid of g.projectIds) {
        map.set(pid, g.id);
      }
    }
    return map;
  }, [folderGroups]);

  const filterTitle = useMemo(() => {
    switch (activeFilter.type) {
      case 'inbox':
        return 'Inbox';
      case 'today':
        return 'Today';
      case 'tomorrow':
        return 'Tomorrow';
      case 'next7':
        return 'Next 7 Days';
      case 'completed':
        return 'Completed Tasks';
      case 'trash':
        return 'Trash';
      case 'tag':
        return activeFilter.tag ? `#${activeFilter.tag}` : 'Tagged Tasks';
      case 'folderGroup':
        return folderGroups.find((g) => g.id === activeFilter.groupId)?.name || 'Folder';
      case 'folder':
        return folders.find((f) => f.id === activeFilter.folderId)?.title || 'Project';
      default:
        return 'All Tasks';
    }
  }, [activeFilter, folderGroups, folders]);

  const effectiveTargetFolderId = useMemo(() => {
    if (
      activeFilter.type === 'folder' &&
      folders.some((f) => f.id === activeFilter.folderId)
    ) {
      return activeFilter.folderId;
    }
    if (activeFilter.type === 'folderGroup') {
      const grp = folderGroups.find((g) => g.id === activeFilter.groupId);
      const firstInGroup = folders.find((f) => grp?.projectIds.includes(f.id));
      if (firstInGroup) return firstInGroup.id;
    }
    if (folders.some((f) => f.id === newFolderId)) {
      return newFolderId;
    }
    return folders[0]?.id ?? '';
  }, [activeFilter, folderGroups, folders, newFolderId]);

  const matchesSmartFilter = (task: ProjectTask, allSubtasks: ProjectTask[]): boolean => {
    if (task.deletedAt) return false;
    if (activeFilter.type === 'completed') {
      return task.status === 'completed';
    }
    const getTaskDate = (t: ProjectTask) => t.plannedDate || t.due;
    if (activeFilter.type === 'today') {
      return getTaskDate(task) === todayYmd || allSubtasks.some((st) => getTaskDate(st) === todayYmd);
    }
    if (activeFilter.type === 'tomorrow') {
      return getTaskDate(task) === tomorrowYmd || allSubtasks.some((st) => getTaskDate(st) === tomorrowYmd);
    }
    if (activeFilter.type === 'next7') {
      const inRange = (d?: string) => Boolean(d && d >= todayYmd && d <= next7Ymd);
      return inRange(getTaskDate(task)) || allSubtasks.some((st) => inRange(getTaskDate(st)));
    }
    if (activeFilter.type === 'inbox') {
      return !task.plannedDate && !task.due;
    }
    if (activeFilter.type === 'tag') {
      const targetTag = activeFilter.tag;
      if (!targetTag) return Boolean(task.tags && task.tags.length > 0);
      return Boolean(task.tags?.includes(targetTag));
    }
    return true;
  };

  // Flat list of tasks matching the active sidebar scope (used for Matrix, Kanban, Timeline)
  const scopedFlatTasks = useMemo(() => {
    const result: Array<{ task: ProjectTask; projectTitle: string }> = [];
    for (const folder of folders) {
      if (activeFilter.type === 'folder' && folder.id !== activeFilter.folderId) {
        continue;
      }
      if (activeFilter.type === 'folderGroup') {
        const grp = folderGroups.find((g) => g.id === activeFilter.groupId);
        if (!grp?.projectIds.includes(folder.id)) continue;
      }
      for (const task of folder.tasks) {
        if (task.deletedAt) continue;
        if (matchesSmartFilter(task, [])) {
          result.push({ task, projectTitle: folder.title });
        }
      }
    }
    return result;
  }, [folders, folderGroups, activeFilter, todayYmd, tomorrowYmd, next7Ymd]);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || !effectiveTargetFolderId) return;
    setIsAddingTask(true);
    try {
      const parsedTags = parseTagsString(newTagsInput);
      const activeTag =
        activeFilter.type === 'tag' && activeFilter.tag ? [activeFilter.tag] : [];
      const combinedTags = Array.from(new Set([...parsedTags, ...activeTag]));

      const defaultPlannedDate =
        newPlannedDate ||
        (activeFilter.type === 'today'
          ? todayYmd
          : activeFilter.type === 'tomorrow'
            ? tomorrowYmd
            : undefined);
      const parsedPlannedMin = newPlannedDuration.trim()
        ? Math.max(1, Number(newPlannedDuration) || 0)
        : undefined;

      await onAddTask(effectiveTargetFolderId, {
        title: trimmed,
        priority: newPriority,
        plannedDate: defaultPlannedDate,
        plannedTime: newPlannedTime.trim() || undefined,
        plannedDurationMin: parsedPlannedMin,
        due: newDue || undefined,
        tags: combinedTags.length > 0 ? combinedTags : undefined,
      });
      setNewTitle('');
      setNewPlannedDate('');
      setNewPlannedTime('');
      setNewPlannedDuration('');
      setNewDue('');
      setNewTagsInput('');
      setNewPriority('none');
      setOpenQuickOption('none');
    } finally {
      setIsAddingTask(false);
    }
  };

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    onCreateFolderGroup(trimmed, newGroupAccent);
    setNewGroupName('');
    setCreatePanel('none');
  };

  const handleCreateProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectTitle.trim();
    if (!trimmed) return;
    setIsCreatingProject(true);
    try {
      const targetGroup =
        newProjectGroupId ||
        (activeFilter.type === 'folderGroup' ? activeFilter.groupId : '');
      await onCreateProject(trimmed, targetGroup || undefined);
      setNewProjectTitle('');
      setCreatePanel('none');
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleAddSubtaskSubmit = async (e: React.FormEvent, parentTask: ProjectTask) => {
    e.preventDefault();
    const trimmed = subtaskTitle.trim();
    if (!trimmed) return;
    setIsAddingSubtask(true);
    try {
      await onAddTask(parentTask.listId, {
        title: trimmed,
        priority: subtaskPriority,
        parentId: parentTask.id,
      });
      setSubtaskTitle('');
      setSubtaskParentId(null);
    } finally {
      setIsAddingSubtask(false);
    }
  };

  const openEditModal = (task: ProjectTask) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditFolderId(task.listId);
    setEditPriority(task.priority);
    setEditPlannedDate(task.plannedDate || '');
    setEditPlannedTime(task.plannedTime || '');
    setEditPlannedDuration(task.plannedDurationMin ? String(task.plannedDurationMin) : '');
    setEditStartTime(task.startTime || '');
    setEditEndTime(task.endTime || '');
    setEditDue(task.due || '');
    setEditTags((task.tags || []).map((t) => `#${t}`).join(' '));
    setEditNotes(task.notes || '');
    setEditCategory(task.category || categories[0] || 'Work');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;
    setIsSavingEdit(true);
    try {
      const parsedPlannedMin = editPlannedDuration.trim()
        ? Math.max(1, Number(editPlannedDuration) || 0)
        : undefined;

      await onUpdateTask(editingTask, {
        title: editTitle.trim(),
        priority: editPriority,
        plannedDate: editPlannedDate || undefined,
        plannedTime: editPlannedTime.trim() || undefined,
        plannedDurationMin: parsedPlannedMin,
        startTime: editStartTime.trim() || undefined,
        endTime: editEndTime.trim() || undefined,
        due: editDue || undefined,
        notes: editNotes.trim() || undefined,
        tags: parseTagsString(editTags),
        category: editCategory.trim() || 'Work',
        targetListId: !editingTask.parentId ? editFolderId : undefined,
      });
      setEditingTask(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!deletingTask) return;
    setIsDeleting(true);
    try {
      await onPermanentDeleteTask(deletingTask);
      setDeletingTask(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const buildFocusItem = (
    task: ProjectTask,
    folderTitle: string,
    isSubtask: boolean,
  ): FocusItem => ({
    id: `${task.source}:${task.id}`,
    title: task.title,
    projectLabel: folderTitle,
    source: isSubtask ? 'google-subtask' : task.source === 'google' ? 'google-task' : 'custom-task',
    priority: task.priority,
    category: task.category,
    tags: task.tags,
    plannedDurationMin: task.plannedDurationMin,
    googleTaskListId: task.source === 'google' ? task.listId : undefined,
    googleTaskId: task.source === 'google' ? task.id : undefined,
  });

  const handleTaskDragOver = (
    e: React.DragEvent,
    targetTask: ProjectTask,
    sameLevelSiblings: ProjectTask[],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggingTask || draggingTask.id === targetTask.id) {
      setDropPreview(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const remaining = sameLevelSiblings.filter((s) => s.id !== draggingTask.id);
    const targetIdx = remaining.findIndex((s) => s.id === targetTask.id);

    if (relY < rect.height * 0.5) {
      setDropPreview({
        targetTaskId: targetTask.id,
        action: 'before',
        targetListId: targetTask.listId,
        targetParentId: undefined,
        previousTaskId: targetIdx > 0 ? remaining[targetIdx - 1].id : undefined,
      });
      return;
    }

    setDropPreview({
      targetTaskId: targetTask.id,
      action: 'after',
      targetListId: targetTask.listId,
      targetParentId: undefined,
      previousTaskId: targetIdx >= 0 ? remaining[targetIdx].id : undefined,
    });
  };

  const handleBottomZoneDragOver = (
    e: React.DragEvent,
    listId: string,
    sameLevelSiblings: ProjectTask[],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggingTask) return;
    const remaining = sameLevelSiblings.filter((s) => s.id !== draggingTask.id);
    const lastSibling = remaining[remaining.length - 1];
    setDropPreview({
      targetTaskId: `bottom:${listId}`,
      action: 'before',
      targetListId: listId,
      targetParentId: undefined,
      previousTaskId: lastSibling?.id,
    });
  };

  const handleSubtaskDragOver = (
    e: React.DragEvent,
    subtask: ProjectTask,
    parentTask: ProjectTask,
    sameParentSubtasks: ProjectTask[],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draggingTask || draggingTask.id === subtask.id) {
      setDropPreview(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relY = e.clientY - rect.top;

    const remainingSubs = sameParentSubtasks.filter((s) => s.id !== draggingTask.id);
    const sIdx = remainingSubs.findIndex((s) => s.id === subtask.id);
    if (relY < rect.height * 0.5) {
      setDropPreview({
        targetTaskId: subtask.id,
        action: 'before',
        targetListId: parentTask.listId,
        targetParentId: parentTask.id,
        previousTaskId: sIdx > 0 ? remainingSubs[sIdx - 1].id : undefined,
      });
    } else {
      setDropPreview({
        targetTaskId: subtask.id,
        action: 'after',
        targetListId: parentTask.listId,
        targetParentId: parentTask.id,
        previousTaskId: sIdx >= 0 ? remainingSubs[sIdx].id : undefined,
      });
    }
  };

  const handleExecuteTaskDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const currentPreview = dropPreview;
    const currentDragged = draggingTask;
    setDropPreview(null);
    setDraggingTask(null);

    if (!currentPreview) return;
    let taskId = currentDragged?.id;
    let fromListId = currentDragged?.listId;

    if (!taskId || !fromListId) {
      try {
        const raw = e.dataTransfer.getData('application/cadence-task');
        if (raw) {
          const parsed = JSON.parse(raw) as { id: string; listId: string };
          taskId = parsed.id;
          fromListId = parsed.listId;
        }
      } catch {
        // ignore
      }
    }

    if (!taskId || !fromListId) return;
    await onPlaceTask({
      taskId,
      fromListId,
      targetListId: currentPreview.targetListId,
      targetParentId: currentPreview.targetParentId,
      previousTaskId: currentPreview.previousTaskId,
    });
  };

  const handleProjectHeaderDrop = async (e: React.DragEvent, targetListId: string) => {
    e.preventDefault();
    setDragOverProjectId(null);
    setDropPreview(null);
    setDraggingTask(null);
    try {
      const raw = e.dataTransfer.getData('application/cadence-task');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id: string; listId: string };
      if (parsed.id && parsed.listId && parsed.listId !== targetListId) {
        await onDropTaskToProject(parsed.id, parsed.listId, targetListId);
      }
    } catch {
      // ignore
    }
  };

  // Render a single Task Row + its expandable subtasks
  const renderTaskRow = (
    task: ProjectTask,
    projectTitle: string,
    subtasks: ProjectTask[],
    taskIdx: number,
    siblings: ProjectTask[],
    allSubtasksMap: Map<string, ProjectTask[]>,
  ) => {
    const isSelected = activeFocusId === `${task.source}:${task.id}`;
    const isCompleted = task.status === 'completed';
    const isSubtasksCollapsed = collapsedSubtasksForTask[task.id] ?? false;
    const rowPreview = dropPreview?.targetTaskId === task.id ? dropPreview : null;
    const openSubCount = subtasks.filter((s) => s.status === 'needsAction').length;
    const prevTopTask = taskIdx > 0 ? siblings[taskIdx - 1] : null;
    const prevParentSubs = prevTopTask ? allSubtasksMap.get(prevTopTask.id) || [] : [];
    const prevParentLastSub =
      prevParentSubs.length > 0 ? prevParentSubs[prevParentSubs.length - 1] : undefined;

    return (
      <li key={task.id}>
        <div
          draggable
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(
              'application/cadence-task',
              JSON.stringify({ id: task.id, listId: task.listId }),
            );
            setDraggingTask({
              id: task.id,
              listId: task.listId,
              parentId: undefined,
              hasSubtasks: subtasks.length > 0,
            });
          }}
          onDragEnd={() => {
            setDraggingTask(null);
            setDropPreview(null);
          }}
          onDragOver={(e) => handleTaskDragOver(e, task, siblings)}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setDropPreview((prev) => (prev?.targetTaskId === task.id ? null : prev));
            }
          }}
          onDrop={handleExecuteTaskDrop}
          className={`relative group min-h-[48px] px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2 sm:gap-3 transition-colors cursor-grab active:cursor-grabbing ${
            rowPreview?.action === 'indent'
              ? 'bg-blue-500/10'
              : isSelected
                ? 'bg-blue-500/[0.08]'
                : 'hover:bg-slate-50/90 dark:hover:bg-white/[0.03]'
          }`}
        >
          {/* Horizontal insertion line strictly between tasks */}
          {rowPreview?.action === 'before' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[2px] left-3 right-3 h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)] z-20 flex items-center"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-sky-300 ring-2 ring-sky-500 -ml-1" />
            </div>
          )}
          {rowPreview?.action === 'after' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[2px] left-3 right-3 h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)] z-20 flex items-center"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-sky-300 ring-2 ring-sky-500 -ml-1" />
            </div>
          )}

          <div className="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onToggleComplete(task)}
              aria-label={
                isCompleted ? `Mark ${task.title} incomplete` : `Complete ${task.title}`
              }
              className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border-2 shrink-0 transition-colors ${
                isCompleted
                  ? CHECKBOX_DONE[task.priority]
                  : `bg-transparent ${CHECKBOX_RING[task.priority]}`
              }`}
            >
              {isCompleted && <Check className="w-3 h-3 stroke-[3]" />}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {subtasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSubtasksForTask((prev) => ({
                        ...prev,
                        [task.id]: !isSubtasksCollapsed,
                      }))
                    }
                    aria-label={isSubtasksCollapsed ? 'Expand subtasks' : 'Collapse subtasks'}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]"
                  >
                    {isSubtasksCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEditModal(task)}
                  className="min-w-0 flex-1 text-left py-0.5 rounded focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                  <span
                    className={`text-sm leading-snug ${
                      isCompleted
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : isSelected
                          ? 'font-semibold text-blue-600 dark:text-blue-400'
                          : 'font-medium text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </span>
                </button>

                {isSelected && (isTimerRunning || elapsedTimerSeconds > 0) && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 font-mono tabular-nums shrink-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isTimerRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                      }`}
                    />
                    <span>
                      {isTimerRunning ? 'Focusing' : 'Paused'} · {formatHMS(liveTimerSeconds)}
                    </span>
                  </span>
                )}
              </div>

              {(task.plannedDate ||
                task.plannedTime ||
                task.plannedDurationMin ||
                task.due ||
                task.priority !== 'none' ||
                task.workflowStatus === 'In Progress' ||
                task.workflowStatus === 'Rescheduled' ||
                (task.durationMin && task.durationMin > 0) ||
                (task.tags && task.tags.length > 0) ||
                subtasks.length > 0 ||
                task.notes) && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {task.priority !== 'none' && (
                    <span className={`font-medium capitalize ${PRIORITY_TEXT[task.priority]}`}>
                      {task.priority}
                    </span>
                  )}
                  {!isCompleted && task.workflowStatus === 'In Progress' && (
                    <span className="font-medium text-blue-500 dark:text-blue-400">
                      In Progress
                    </span>
                  )}
                  {!isCompleted && task.workflowStatus === 'Rescheduled' && (
                    <span className="font-medium text-amber-500 dark:text-amber-400">
                      Rescheduled
                    </span>
                  )}
                  {(task.plannedDate || task.plannedTime || task.plannedDurationMin) && (
                    <span
                      className={
                        task.plannedDate && task.plannedDate < todayYmd && !isCompleted
                          ? 'text-amber-500 dark:text-amber-400 font-medium'
                          : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      Plan
                      {task.plannedDate ? ` ${formatDueYmd(task.plannedDate)}` : ''}
                      {task.plannedTime ? ` ${formatClockTime12h(task.plannedTime)}` : ''}
                      {task.plannedDurationMin ? ` (${task.plannedDurationMin}m)` : ''}
                    </span>
                  )}
                  {task.due && (
                    <span
                      className={
                        task.due < todayYmd && !isCompleted
                          ? 'text-rose-400 font-medium'
                          : ''
                      }
                    >
                      Due {formatDueYmd(task.due)}
                    </span>
                  )}
                  {task.durationMin && task.durationMin > 0 ? (
                    <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {Math.round(task.durationMin)}m tracked
                    </span>
                  ) : null}
                  {subtasks.length > 0 && (
                    <span className="tabular-nums">
                      {subtasks.length - openSubCount}/{subtasks.length} subtasks
                    </span>
                  )}
                  {task.tags &&
                    task.tags.map((tag) => (
                      <span key={tag} className="text-slate-400 dark:text-slate-400">
                        #{tag}
                      </span>
                    ))}
                  {task.notes && (
                    <span className="truncate max-w-[200px] text-slate-400 dark:text-slate-500">
                      {task.notes}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                onSelectFocusItem(buildFocusItem(task, projectTitle, false), true)
              }
              title="Focus timer on this task"
              aria-label={`Start focus timer for ${task.title}`}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/12 transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden @xl:inline">Focus</span>
            </button>

            {onPinTaskAsCountdown && task.status !== 'completed' && (
              <button
                type="button"
                onClick={() => onPinTaskAsCountdown(task, projectTitle)}
                title="Pin task as countdown before doing it"
                aria-label={`Pin ${task.title} as countdown`}
                className="p-2 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/12 transition-colors"
              >
                <Hourglass className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="hidden @xl:flex items-center gap-0.5 opacity-75 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => {
                  setSubtaskParentId(subtaskParentId === task.id ? null : task.id);
                  setSubtaskTitle('');
                }}
                title="Add subtask"
                aria-label={`Add subtask to ${task.title}`}
                className="p-2 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEditModal(task)}
                title="Edit task"
                aria-label={`Edit ${task.title}`}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTrashTask(task)}
                title="Move to trash"
                aria-label={`Move ${task.title} to trash`}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (taskMenuState?.task.id === task.id) {
                  setTaskMenuState(null);
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                setTaskMenuState({
                  task,
                  rectTop: rect.top,
                  rectBottom: rect.bottom,
                  rectRight: rect.right,
                  isSubtask: false,
                  hasSubtasks: subtasks.length > 0,
                  prevTopTask: prevTopTask || undefined,
                  prevParentLastSub,
                  canMoveUp: taskIdx > 0,
                  canMoveDown: taskIdx < siblings.length - 1,
                });
              }}
              aria-label={`More actions for ${task.title}`}
              aria-expanded={taskMenuState?.task.id === task.id}
              title="More actions"
              className={`min-h-[36px] min-w-[36px] p-2 rounded-lg flex items-center justify-center transition-colors ${
                taskMenuState?.task.id === task.id
                  ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-white'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Add Subtask Form */}
        {subtaskParentId === task.id && (
          <form
            onSubmit={(e) => handleAddSubtaskSubmit(e, task)}
            className="pl-12 pr-5 py-3 bg-slate-50/70 dark:bg-[#13161D] border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center gap-2.5"
          >
            <CornerDownRight
              className="w-3.5 h-3.5 text-slate-400 shrink-0"
              aria-hidden="true"
            />
            <input
              type="text"
              value={subtaskTitle}
              onChange={(e) => setSubtaskTitle(e.target.value)}
              placeholder="Add subtask..."
              autoFocus
              className="flex-1 min-w-[140px] min-h-[38px] px-3 py-1.5 text-xs bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <select
              aria-label="Subtask priority"
              value={subtaskPriority}
              onChange={(e) => setSubtaskPriority(e.target.value as PriorityLevel)}
              className="min-h-[38px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-800 dark:text-slate-200"
            >
              <option value="none">No priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              disabled={!subtaskTitle.trim() || isAddingSubtask}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 disabled:opacity-50"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setSubtaskParentId(null)}
              className="min-h-[38px] px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Inline Expanded Subtasks */}
        {!isSubtasksCollapsed && subtasks.length > 0 && (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.05] bg-slate-50/40 dark:bg-[#13161D]/70">
            {subtasks.map((subtask, subIdx) => {
              const isSubSelected = activeFocusId === `${subtask.source}:${subtask.id}`;
              const isSubDone = subtask.status === 'completed';
              const subPreview = dropPreview?.targetTaskId === subtask.id ? dropPreview : null;

              return (
                <li
                  key={subtask.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData(
                      'application/cadence-task',
                      JSON.stringify({ id: subtask.id, listId: subtask.listId }),
                    );
                    setDraggingTask({
                      id: subtask.id,
                      listId: subtask.listId,
                      parentId: task.id,
                      hasSubtasks: false,
                    });
                  }}
                  onDragEnd={() => {
                    setDraggingTask(null);
                    setDropPreview(null);
                  }}
                  onDragOver={(e) =>
                    handleSubtaskDragOver(e, subtask, task, subtasks)
                  }
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDropPreview((prev) =>
                        prev?.targetTaskId === subtask.id ? null : prev,
                      );
                    }
                  }}
                  onDrop={handleExecuteTaskDrop}
                  className={`relative group/sub min-h-[44px] pl-8 sm:pl-12 pr-3.5 sm:pr-5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-grab active:cursor-grabbing ${
                    isSubSelected
                      ? 'bg-blue-500/[0.08]'
                      : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  {subPreview?.action === 'before' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-[2px] left-12 right-3 h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)] z-20 flex items-center"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-300 ring-2 ring-sky-500 -ml-1" />
                    </div>
                  )}
                  {subPreview?.action === 'after' && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-[2px] left-12 right-3 h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)] z-20 flex items-center"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-300 ring-2 ring-sky-500 -ml-1" />
                    </div>
                  )}

                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <CornerDownRight
                      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mt-1 shrink-0"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => onToggleComplete(subtask)}
                      aria-label={
                        isSubDone
                          ? `Mark ${subtask.title} incomplete`
                          : `Complete ${subtask.title}`
                      }
                      className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border-2 shrink-0 transition-colors ${
                        isSubDone
                          ? CHECKBOX_DONE[subtask.priority]
                          : `bg-transparent ${CHECKBOX_RING[subtask.priority]}`
                      }`}
                    >
                      {isSubDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(subtask)}
                          className="min-w-0 text-left py-0.5"
                        >
                          <span
                            className={`text-[13px] leading-snug ${
                              isSubDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : isSubSelected
                                  ? 'font-semibold text-blue-500 dark:text-blue-400'
                                  : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {subtask.title}
                          </span>
                        </button>
                        {isSubSelected && (isTimerRunning || elapsedTimerSeconds > 0) && (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 font-mono tabular-nums shrink-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isTimerRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                              }`}
                            />
                            <span>
                              {isTimerRunning ? 'Focusing' : 'Paused'} ·{' '}
                              {formatHMS(liveTimerSeconds)}
                            </span>
                          </span>
                        )}
                      </div>
                      {subtask.due && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDueYmd(subtask.due)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectFocusItem(buildFocusItem(subtask, projectTitle, true), true)
                      }
                      title="Focus timer"
                      aria-label={`Start focus timer for ${subtask.title}`}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg text-xs font-medium text-blue-500 dark:text-blue-400 hover:bg-blue-500/12 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span className="hidden @xl:inline">Focus</span>
                    </button>

                    <div className="hidden @xl:flex items-center gap-0.5 opacity-75 group-hover/sub:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditModal(subtask)}
                        aria-label={`Edit ${subtask.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrashTask(subtask)}
                        aria-label={`Trash ${subtask.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (taskMenuState?.task.id === subtask.id) {
                          setTaskMenuState(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        setTaskMenuState({
                          task: subtask,
                          rectTop: rect.top,
                          rectBottom: rect.bottom,
                          rectRight: rect.right,
                          isSubtask: true,
                          hasSubtasks: false,
                          parentTaskId: task.id,
                          canMoveUp: subIdx > 0,
                          canMoveDown: subIdx < subtasks.length - 1,
                        });
                      }}
                      aria-label={`More actions for ${subtask.title}`}
                      aria-expanded={taskMenuState?.task.id === subtask.id}
                      title="More actions"
                      className={`min-h-[34px] min-w-[34px] p-1.5 rounded-lg flex items-center justify-center transition-colors ${
                        taskMenuState?.task.id === subtask.id
                          ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-white'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  };

  // Render a single Project section (single-list focused or inside a Folder)
  const renderProjectBlock = (folder: ProjectFolder, singleListFocused: boolean) => {
    const isExpanded = singleListFocused || (expandedFolderIds[folder.id] ?? true);
    const showCompleted =
      activeFilter.type === 'completed' || (showCompletedMap[folder.id] ?? false);

    const subtasksByParent = new Map<string, ProjectTask[]>();
    for (const t of folder.tasks) {
      if (t.parentId && !t.deletedAt) {
        const arr = subtasksByParent.get(t.parentId) || [];
        arr.push(t);
        subtasksByParent.set(t.parentId, arr);
      }
    }

    const topLevelTasks = folder.tasks.filter(
      (t) =>
        !t.parentId &&
        !t.deletedAt &&
        matchesSmartFilter(t, subtasksByParent.get(t.id) || []),
    );
    const activeTopLevel = topLevelTasks.filter((t) => t.status === 'needsAction');
    const completedTopLevel = topLevelTasks.filter((t) => t.status === 'completed');
    const visibleTopLevel =
      activeFilter.type === 'completed' ? completedTopLevel : activeTopLevel;

    if (!singleListFocused && activeFilter.type !== 'all' && topLevelTasks.length === 0) {
      return null;
    }

    const currentGroupId = projectGroupLookup.get(folder.id) || '';
    const isDragTarget = dragOverProjectId === folder.id;

    return (
      <div
        key={folder.id}
        className="border-t border-slate-200/80 dark:border-white/[0.07]"
      >
        {/* Project Header */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverProjectId(folder.id);
          }}
          onDragLeave={() => setDragOverProjectId(null)}
          onDrop={(e) => handleProjectHeaderDrop(e, folder.id)}
          className={`min-h-[48px] px-5 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
            isDragTarget
              ? 'bg-blue-500/12'
              : 'bg-slate-50/70 dark:bg-[#1B1F28]/80'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {!singleListFocused && (
              <button
                type="button"
                onClick={() => onToggleFolder(folder.id)}
                aria-expanded={isExpanded}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/[0.06] text-slate-400 shrink-0"
              >
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            )}

            <FolderKanban className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />

            {editingProjectId === folder.id ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!editingProjectTitle.trim()) {
                    setEditingProjectId(null);
                    return;
                  }
                  setIsSavingProjectRename(true);
                  try {
                    await onRenameProject(folder.id, editingProjectTitle.trim());
                    setEditingProjectId(null);
                  } finally {
                    setIsSavingProjectRename(false);
                  }
                }}
                className="flex items-center gap-2 flex-1 min-w-0"
              >
                <input
                  type="text"
                  value={editingProjectTitle}
                  onChange={(e) => setEditingProjectTitle(e.target.value)}
                  autoFocus
                  className="flex-1 min-w-[120px] min-h-[36px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-blue-500/60 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={isSavingProjectRename}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProjectId(null)}
                  className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {folder.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {folderGroups.length > 0 && (
              <select
                aria-label={`Folder for ${folder.title}`}
                value={currentGroupId}
                onChange={(e) =>
                  onMoveProjectToGroup(folder.id, e.target.value || null)
                }
                className="max-w-[130px] min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#171A21] text-xs text-slate-600 dark:text-slate-300"
              >
                <option value="">No Folder</option>
                {folderGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingProjectId(folder.id);
                setEditingProjectTitle(folder.title);
              }}
              aria-label={`Rename ${folder.title}`}
              className="p-2 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>

            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {activeTopLevel.length}
            </span>
          </div>
        </div>

        {/* Open Tasks */}
        {isExpanded && (
          <div>
            {visibleTopLevel.length === 0 ? (
              <div
                onDragOver={(e) => handleBottomZoneDragOver(e, folder.id, visibleTopLevel)}
                onDragLeave={() =>
                  setDropPreview((prev) =>
                    prev?.targetTaskId === `bottom:${folder.id}` ? null : prev,
                  )
                }
                onDrop={handleExecuteTaskDrop}
                className={`px-5 py-6 text-xs transition-colors ${
                  dropPreview?.targetTaskId === `bottom:${folder.id}`
                    ? 'bg-sky-500/10 text-sky-400 font-medium'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {dropPreview?.targetTaskId === `bottom:${folder.id}`
                  ? `Drop to move into ${folder.title}`
                  : `No ${activeFilter.type === 'completed' ? 'completed' : 'open'} tasks`}
              </div>
            ) : (
              <>
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {visibleTopLevel.map((task, idx) =>
                    renderTaskRow(
                      task,
                      folder.title,
                      subtasksByParent.get(task.id) || [],
                      idx,
                      visibleTopLevel,
                      subtasksByParent,
                    ),
                  )}
                </ul>

                {activeFilter.type !== 'completed' && draggingTask && (
                  <div
                    onDragOver={(e) => handleBottomZoneDragOver(e, folder.id, visibleTopLevel)}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDropPreview((prev) =>
                          prev?.targetTaskId === `bottom:${folder.id}` ? null : prev,
                        );
                      }
                    }}
                    onDrop={handleExecuteTaskDrop}
                    className={`relative mx-4 my-2 min-h-[38px] rounded-lg border border-dashed flex items-center justify-center text-xs transition-colors ${
                      dropPreview?.targetTaskId === `bottom:${folder.id}`
                        ? 'border-sky-400 bg-sky-500/10 text-sky-400 font-medium'
                        : 'border-slate-200 dark:border-white/[0.1] text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {dropPreview?.targetTaskId === `bottom:${folder.id}` && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-[2px] left-1 right-1 h-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)] z-20 flex items-center"
                      >
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-300 ring-2 ring-sky-500 -ml-1" />
                      </div>
                    )}
                    <span>Drop here to move to bottom</span>
                  </div>
                )}
              </>
            )}

            {/* Collapsible Completed Section */}
            {activeFilter.type !== 'completed' && completedTopLevel.length > 0 && (
              <div className="border-t border-slate-100 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() =>
                    setShowCompletedMap((prev) => ({
                      ...prev,
                      [folder.id]: !showCompleted,
                    }))
                  }
                  className="w-full min-h-[40px] px-5 py-2.5 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-50/40 dark:bg-[#13161D]/60 transition-colors"
                >
                  {showCompleted ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>Completed ({completedTopLevel.length})</span>
                </button>

                {showCompleted && (
                  <ul className="divide-y divide-slate-100 dark:divide-white/[0.05] opacity-80">
                    {completedTopLevel.map((task, idx) =>
                      renderTaskRow(
                        task,
                        folder.title,
                        subtasksByParent.get(task.id) || [],
                        idx,
                        completedTopLevel,
                        subtasksByParent,
                      ),
                    )}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Single-project vs FolderGroups visibility
  const isSingleProjectView = activeFilter.type === 'folder';

  const visibleGroups = useMemo(() => {
    if (isSingleProjectView || activeFilter.type === 'trash') return [];
    if (activeFilter.type === 'folderGroup') {
      return folderGroups.filter((g) => g.id === activeFilter.groupId);
    }
    return folderGroups;
  }, [activeFilter, folderGroups, isSingleProjectView]);

  const visibleUngroupedProjects = useMemo(() => {
    if (activeFilter.type === 'trash') return [];
    if (isSingleProjectView && activeFilter.type === 'folder') {
      return folders.filter((f) => f.id === activeFilter.folderId);
    }
    if (activeFilter.type === 'folderGroup') return [];
    return folders.filter((f) => !assignedProjectIds.has(f.id));
  }, [activeFilter, folders, assignedProjectIds, isSingleProjectView]);

  const selectedFolderObj = folders.find((f) => f.id === effectiveTargetFolderId);
  const parsedQuickTags = parseTagsString(newTagsInput);

  return (
    <section
      id="projects-section"
      aria-label="Tasks Workspace"
      className="@container bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden"
    >
      {/* Workspace Header + Instant View Switcher */}
      <div className="px-3.5 sm:px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {filterTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            Local offline workspace · Folders stay independent from Excel Categories
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {/* View Mode Switcher: List | Matrix | Kanban | Timeline */}
          {activeFilter.type !== 'trash' && (
            <div
              role="tablist"
              aria-label="Task view mode"
              className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-100 dark:bg-[#111318] border border-slate-200/80 dark:border-white/[0.07] max-w-full overflow-x-auto"
            >
              {(
                [
                  { id: 'list', label: 'List', icon: ListTodo },
                  { id: 'matrix', label: 'Matrix', icon: Grid2X2 },
                  { id: 'kanban', label: 'Kanban', icon: Columns3 },
                  { id: 'timeline', label: 'Timeline', icon: CalendarClock },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                const active = taskViewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onChangeTaskViewMode(v.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCreatePanel((p) => (p === 'group' ? 'none' : 'group'))}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] whitespace-nowrap transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5 text-slate-400" />
            <span>Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setCreatePanel((p) => (p === 'project' ? 'none' : 'project'))}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-blue-400" />
            <span>Project</span>
          </button>

        </div>
      </div>

      {/* New Folder Form */}
      {createPanel === 'group' && (
        <form
          onSubmit={handleCreateGroupSubmit}
          className="px-5 py-3.5 bg-slate-50/70 dark:bg-[#13161D] border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center gap-2.5"
        >
          <input
            type="text"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="Folder name..."
            autoFocus
            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
          />
          <select
            value={newGroupAccent}
            onChange={(e) => setNewGroupAccent(e.target.value as CountdownAccent)}
            className="min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-800 dark:text-slate-200"
          >
            <option value="indigo">Indigo</option>
            <option value="blue">Blue</option>
            <option value="emerald">Emerald</option>
            <option value="amber">Amber</option>
            <option value="rose">Rose</option>
            <option value="violet">Violet</option>
          </select>
          <button
            type="submit"
            disabled={!newGroupName.trim()}
            className="min-h-[40px] px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 disabled:opacity-50"
          >
            Create Folder
          </button>
          <button
            type="button"
            onClick={() => setCreatePanel('none')}
            className="min-h-[40px] px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Cancel
          </button>
        </form>
      )}

      {/* New Project Form */}
      {createPanel === 'project' && (
        <form
          onSubmit={handleCreateProjectSubmit}
          className="px-5 py-3.5 bg-slate-50/70 dark:bg-[#13161D] border-b border-slate-200/80 dark:border-white/[0.07] flex flex-wrap items-center gap-2.5"
        >
          <input
            type="text"
            value={newProjectTitle}
            onChange={(e) => setNewProjectTitle(e.target.value)}
            placeholder="Project name..."
            autoFocus
            className="flex-1 min-w-[180px] min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
          />
          {folderGroups.length > 0 && (
            <select
              value={
                newProjectGroupId ||
                (activeFilter.type === 'folderGroup' ? activeFilter.groupId : '')
              }
              onChange={(e) => setNewProjectGroupId(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-[#1D212B] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-800 dark:text-slate-200"
            >
              <option value="">Top-level Project</option>
              {folderGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  Inside: {g.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            disabled={!newProjectTitle.trim() || isCreatingProject}
            className="min-h-[40px] px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-500 disabled:opacity-50"
          >
            {isCreatingProject ? 'Creating...' : 'Create Project'}
          </button>
          <button
            type="button"
            onClick={() => setCreatePanel('none')}
            className="min-h-[40px] px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Sleek Uncluttered + Add Task Bar */}
      {folders.length > 0 && activeFilter.type !== 'trash' && (
        <form
          onSubmit={handleQuickAddTask}
          className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200/80 dark:border-white/[0.07] space-y-2.5"
        >
          <div className="flex items-center gap-2.5">
            <input
              id="quick-task-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add a task"
              className="flex-1 min-w-0 min-h-[44px] px-4 py-2.5 text-sm bg-slate-50 dark:bg-[#111318] border border-slate-200/80 dark:border-white/[0.08] rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500/70 transition-colors"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || isAddingTask}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-[#242936] disabled:text-slate-400 dark:disabled:text-slate-500 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{isAddingTask ? 'Adding...' : 'Add'}</span>
            </button>
          </div>

          {/* Compact pill buttons for Project, Priority, Due date, Tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!isSingleProjectView && (
              <button
                type="button"
                onClick={() =>
                  setOpenQuickOption((cur) => (cur === 'project' ? 'none' : 'project'))
                }
                className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  openQuickOption === 'project'
                    ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400'
                    : 'bg-slate-100 dark:bg-[#1D212B] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#242936]'
                }`}
              >
                <FolderKanban className="w-3 h-3 text-blue-400" aria-hidden="true" />
                <span>{selectedFolderObj?.title || 'Project'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setOpenQuickOption((cur) => (cur === 'priority' ? 'none' : 'priority'))
              }
              className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                openQuickOption === 'priority' || newPriority !== 'none'
                  ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400'
                  : 'bg-slate-100 dark:bg-[#1D212B] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Flag className="w-3 h-3" aria-hidden="true" />
              <span className="capitalize">
                {newPriority === 'none' ? 'Priority' : `${newPriority}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenQuickOption((cur) => (cur === 'plan' ? 'none' : 'plan'))
              }
              className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                openQuickOption === 'plan' || newPlannedDate || newPlannedTime || newPlannedDuration
                  ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400'
                  : 'bg-slate-100 dark:bg-[#1D212B] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>
                {newPlannedDate || newPlannedTime || newPlannedDuration
                  ? [
                      newPlannedDate ? formatDueYmd(newPlannedDate) : 'Plan',
                      newPlannedTime ? formatClockTime12h(newPlannedTime) : '',
                      newPlannedDuration ? `${newPlannedDuration}m` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : 'Plan time'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenQuickOption((cur) => (cur === 'due' ? 'none' : 'due'))
              }
              className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                openQuickOption === 'due' || newDue
                  ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-[#1D212B] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <CalendarClock className="w-3 h-3" aria-hidden="true" />
              <span>{newDue ? `Due ${formatDueYmd(newDue)}` : 'Due date'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenQuickOption((cur) => (cur === 'tags' ? 'none' : 'tags'))
              }
              className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                openQuickOption === 'tags' || parsedQuickTags.length > 0
                  ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400'
                  : 'bg-slate-100 dark:bg-[#1D212B] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Hash className="w-3 h-3" aria-hidden="true" />
              <span>
                {parsedQuickTags.length > 0
                  ? parsedQuickTags.map((t) => `#${t}`).join(' ')
                  : 'Tags'}
              </span>
            </button>
          </div>

          {/* Subtle expandable row when a pill is clicked */}
          {openQuickOption === 'project' && !isSingleProjectView && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5">
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setNewFolderId(folder.id);
                    setOpenQuickOption('none');
                  }}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    effectiveTargetFolderId === folder.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-[#1D212B] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#242936]'
                  }`}
                >
                  {folder.title}
                </button>
              ))}
            </div>
          )}

          {openQuickOption === 'priority' && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'high', label: 'High' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setNewPriority(p.id);
                    setOpenQuickOption('none');
                  }}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    newPriority === p.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-[#1D212B] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#242936]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {openQuickOption === 'plan' && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setNewPlannedDate(todayYmd)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  newPlannedDate === todayYmd
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#1D212B] text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setNewPlannedDate(tomorrowYmd)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  newPlannedDate === tomorrowYmd
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#1D212B] text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white'
                }`}
              >
                Tomorrow
              </button>
              <input
                type="date"
                aria-label="Planned date"
                value={newPlannedDate}
                onChange={(e) => setNewPlannedDate(e.target.value)}
                className="min-h-[32px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-700 dark:text-slate-200"
              />
              <input
                type="time"
                aria-label="Planned time"
                value={newPlannedTime}
                onChange={(e) => setNewPlannedTime(e.target.value)}
                className="min-h-[32px] px-2.5 py-1 text-xs font-mono bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-700 dark:text-slate-200"
              />
              <input
                type="number"
                min={1}
                aria-label="Planned duration minutes"
                value={newPlannedDuration}
                onChange={(e) => setNewPlannedDuration(e.target.value)}
                placeholder="Min (e.g. 45)"
                className="w-28 min-h-[32px] px-2.5 py-1 text-xs font-mono bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-700 dark:text-slate-200"
              />
              {(newPlannedDate || newPlannedTime || newPlannedDuration) && (
                <button
                  type="button"
                  onClick={() => {
                    setNewPlannedDate('');
                    setNewPlannedTime('');
                    setNewPlannedDuration('');
                    setOpenQuickOption('none');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {openQuickOption === 'due' && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNewDue(todayYmd);
                  setOpenQuickOption('none');
                }}
                className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#1D212B] text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white transition-colors"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewDue(tomorrowYmd);
                  setOpenQuickOption('none');
                }}
                className="min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#1D212B] text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white transition-colors"
              >
                Tomorrow
              </button>
              <input
                type="date"
                aria-label="Due date"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="min-h-[32px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-700 dark:text-slate-200"
              />
              {newDue && (
                <button
                  type="button"
                  onClick={() => {
                    setNewDue('');
                    setOpenQuickOption('none');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {openQuickOption === 'tags' && (
            <div className="pt-1 flex items-center gap-2">
              <input
                type="text"
                aria-label="Tags"
                value={newTagsInput}
                onChange={(e) => setNewTagsInput(e.target.value)}
                placeholder="#deepwork #review"
                autoFocus
                className="flex-1 max-w-xs min-h-[34px] px-3 py-1 text-xs bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => setOpenQuickOption('none')}
                className="min-h-[34px] px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-200"
              >
                Done
              </button>
            </div>
          )}
        </form>
      )}

      {/* VIEW: TRASH */}
      {activeFilter.type === 'trash' ? (
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Deleted tasks can be restored or permanently removed.
            </p>
            {trashedTasks.length > 0 && (
              <button
                type="button"
                onClick={onEmptyTrash}
                className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
              >
                Empty Trash
              </button>
            )}
          </div>

          {trashedTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
              Trash is empty
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-white/[0.06] border border-slate-200/80 dark:border-white/[0.07] rounded-xl overflow-hidden">
              {trashedTasks.map((t) => (
                <li
                  key={t.id}
                  className="min-h-[48px] px-3.5 sm:px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 bg-slate-50/50 dark:bg-[#13161D]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-700 dark:text-slate-200 truncate">
                      {t.title}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {folders.find((f) => f.id === t.listId)?.title || 'Project'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreTask(t)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-white/[0.08] text-xs text-emerald-500 hover:bg-emerald-500/10"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTask(t)}
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg border border-rose-500/25 text-xs text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : taskViewMode === 'matrix' ? (
        <div className="p-4 sm:p-5">
          <EisenhowerMatrix
            tasks={scopedFlatTasks}
            activeFocusId={activeFocusId}
            onMoveQuadrant={onMoveQuadrant}
            onToggleComplete={onToggleComplete}
            onSelectFocusItem={onSelectFocusItem}
            onEditTask={openEditModal}
          />
        </div>
      ) : taskViewMode === 'kanban' ? (
        <div className="p-4 sm:p-5">
          <KanbanBoard
            tasks={scopedFlatTasks}
            activeFocusId={activeFocusId}
            onMoveStage={onMoveKanbanStage}
            onToggleComplete={onToggleComplete}
            onSelectFocusItem={onSelectFocusItem}
            onEditTask={openEditModal}
          />
        </div>
      ) : taskViewMode === 'timeline' ? (
        <div className="p-4 sm:p-5">
          <TaskTimelineView
            tasks={scopedFlatTasks}
            events={events}
            hiddenCalendarIds={hiddenCalendarIds}
            activeFocusId={activeFocusId}
            onRescheduleTask={onRescheduleTaskDue}
            onToggleComplete={onToggleComplete}
            onSelectFocusItem={onSelectFocusItem}
            onEditTask={openEditModal}
          />
        </div>
      ) : (
        /* LIST VIEW: Single-List Focused or Folder Hierarchy */
        <div>
          {visibleGroups.length === 0 && visibleUngroupedProjects.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Folder className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="mt-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                No projects yet
              </p>
            </div>
          ) : (
            <>
              {visibleGroups.map((group) => {
                const groupProjects = group.projectIds
                  .map((pid) => folders.find((f) => f.id === pid))
                  .filter((f): f is ProjectFolder => Boolean(f));
                const isGroupExpanded = expandedGroups[group.id] ?? true;
                const iconColor = GROUP_ACCENT_ICON[group.accent] || 'text-indigo-400';
                const totalOpen = groupProjects.reduce(
                  (sum, p) =>
                    sum +
                    p.tasks.filter(
                      (t) => t.status === 'needsAction' && !t.deletedAt,
                    ).length,
                  0,
                );

                return (
                  <div
                    key={group.id}
                    className="border-t border-slate-200/80 dark:border-white/[0.07]"
                  >
                    {/* Folder Header */}
                    <div className="min-h-[48px] px-5 py-3 bg-slate-100/70 dark:bg-[#1D212B]/65 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGroups((prev) => ({
                              ...prev,
                              [group.id]: !isGroupExpanded,
                            }))
                          }
                          aria-label={isGroupExpanded ? `Collapse ${group.name}` : `Expand ${group.name}`}
                          className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/[0.06] text-slate-400"
                        >
                          {isGroupExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>

                        {isGroupExpanded ? (
                          <FolderOpen className={`w-4 h-4 shrink-0 ${iconColor}`} />
                        ) : (
                          <Folder className={`w-4 h-4 shrink-0 ${iconColor}`} />
                        )}

                        {editingGroupId === group.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingGroupName.trim()) {
                                onRenameFolderGroup(group.id, editingGroupName.trim());
                              }
                              setEditingGroupId(null);
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={editingGroupName}
                              onChange={(e) => setEditingGroupName(e.target.value)}
                              autoFocus
                              className="min-h-[34px] px-2.5 py-1 text-xs bg-white dark:bg-[#111318] border border-blue-500/60 rounded-lg text-slate-900 dark:text-slate-100"
                            />
                            <button
                              type="submit"
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium"
                            >
                              Save
                            </button>
                          </form>
                        ) : (
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {group.name}
                          </span>
                        )}

                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          · {groupProjects.length} {groupProjects.length === 1 ? 'project' : 'projects'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mr-1">
                          {totalOpen}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCreatePanel('project');
                            setNewProjectGroupId(group.id);
                          }}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-blue-500 dark:text-blue-400 hover:bg-blue-500/12 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Project</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGroupId(group.id);
                            setEditingGroupName(group.name);
                          }}
                          aria-label={`Rename ${group.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingGroup(group)}
                          aria-label={`Remove ${group.name}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isGroupExpanded && (
                      <div className="pl-3 sm:pl-4">
                        {groupProjects.length === 0 ? (
                          <div className="px-5 py-4 text-xs text-slate-400 dark:text-slate-500 border-t border-slate-200/80 dark:border-white/[0.06]">
                            No projects inside {group.name}
                          </div>
                        ) : (
                          groupProjects.map((proj) => renderProjectBlock(proj, false))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {visibleUngroupedProjects.map((proj) =>
                renderProjectBlock(proj, isSingleProjectView),
              )}
            </>
          )}
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-task-title"
          onClick={() => {
            if (!isSavingEdit) setEditingTask(null);
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-white/[0.08] rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3
                id="edit-task-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Edit {editingTask.parentId ? 'Subtask' : 'Task'}
              </h3>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingTask(null);
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                aria-label="Close edit dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!editingTask.parentId && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Project
                  </label>
                  <select
                    value={editFolderId}
                    onChange={(e) => setEditFolderId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    {folders
                      .filter((f) => f.source === editingTask.source)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Due Date (Deadline)
                </label>
                <input
                  type="date"
                  value={editDue}
                  onChange={(e) => setEditDue(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Google-Calendar-style Planned Schedule (separate from Due Date) */}
            <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#111318]/70 p-3 space-y-2.5">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Planned Schedule <span className="text-slate-400 font-normal">(when you plan to do it)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Planned Date
                  </label>
                  <input
                    type="date"
                    value={editPlannedDate}
                    onChange={(e) => setEditPlannedDate(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Planned Time (24h)
                  </label>
                  <input
                    type="time"
                    value={editPlannedTime}
                    onChange={(e) => setEditPlannedTime(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Planned Duration (Min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editPlannedDuration}
                    onChange={(e) => setEditPlannedDuration(e.target.value)}
                    placeholder="e.g. 45"
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#171A21] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Priority Color Flag
              </span>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { key: 'high', label: 'High', dot: 'bg-rose-500' },
                    { key: 'medium', label: 'Medium', dot: 'bg-amber-500' },
                    { key: 'low', label: 'Low', dot: 'bg-blue-500' },
                    { key: 'none', label: 'None', dot: 'bg-zinc-500' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setEditPriority(p.key)}
                    className={`flex items-center justify-center gap-1.5 min-h-[38px] py-2 rounded-lg border text-xs font-medium transition-colors ${
                      editPriority === p.key
                        ? 'border-blue-500/60 bg-blue-500/12 text-blue-400'
                        : 'border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${p.dot}`} />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Independent Excel Category */}
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Excel Category (independent of folder)
              </label>
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                {!categories.includes(editCategory) && editCategory && (
                  <option value={editCategory}>{editCategory}</option>
                )}
              </select>
            </div>

            {/* Automatic App Tracking + Optional Manual Start & End Time */}
            <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/50 dark:bg-[#111318]/50 px-3.5 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Actual Start / End Time &amp; Status
                </span>
                <span
                  className={`font-semibold ${
                    editingTask.status === 'completed'
                      ? 'text-emerald-500'
                      : editingTask.workflowStatus === 'In Progress'
                        ? 'text-blue-500'
                        : editingTask.workflowStatus === 'Rescheduled'
                          ? 'text-amber-500'
                          : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {editingTask.status === 'completed'
                    ? 'Done'
                    : editingTask.workflowStatus || 'Not Started'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Start Time (optional)
                  </label>
                  <input
                    type="time"
                    value={editStartTime}
                    onChange={(e) => setEditStartTime(e.target.value)}
                    className="w-full min-h-[36px] px-2 py-1 text-xs font-mono bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    End Time (optional)
                  </label>
                  <input
                    type="time"
                    value={editEndTime}
                    onChange={(e) => setEditEndTime(e.target.value)}
                    className="w-full min-h-[36px] px-2 py-1 text-xs font-mono bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex flex-col justify-end">
                  <div className="min-h-[36px] flex items-center px-2.5 rounded-lg bg-slate-100/80 dark:bg-white/[0.04] text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    Tracked:{' '}
                    {editingTask.durationMin && editingTask.durationMin > 0
                      ? `${Math.round(editingTask.durationMin * 10) / 10}m`
                      : '—'}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Leave blank to let the focus timer and checkbox fill these automatically, or enter times manually.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Tags
              </label>
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="#exam #deepwork"
                className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Notes
              </label>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111318] border border-slate-200 dark:border-white/[0.08] rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const folderTitle =
                    folders.find((f) => f.id === editingTask.listId)?.title || 'Task';
                  onSelectFocusItem(
                    buildFocusItem(editingTask, folderTitle, Boolean(editingTask.parentId)),
                    true,
                  );
                  setEditingTask(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-blue-500/12 text-blue-500 dark:text-blue-400 text-xs font-medium hover:bg-blue-500/20"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Focus</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  disabled={isSavingEdit}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editTitle.trim() || isSavingEdit}
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 disabled:opacity-50"
                >
                  {isSavingEdit ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal (only from Trash) */}
      <ConfirmModal
        isOpen={Boolean(deletingTask)}
        title={`Permanently delete "${deletingTask?.title}"?`}
        description="This will permanently delete this item and cannot be undone."
        confirmLabel="Delete Forever"
        variant="danger"
        isBusy={isDeleting}
        onConfirm={handleConfirmPermanentDelete}
        onCancel={() => setDeletingTask(null)}
      />

      {/* Delete Folder Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deletingGroup)}
        title={`Remove folder "${deletingGroup?.name}"?`}
        description="Projects inside this folder will move back to top-level Projects."
        confirmLabel="Remove Folder"
        variant="danger"
        onConfirm={() => {
          if (deletingGroup) onDeleteFolderGroup(deletingGroup.id);
          setDeletingGroup(null);
        }}
        onCancel={() => setDeletingGroup(null)}
      />

      {/* Three-Dots Floating Action Menu for Task / Subtask Rows */}
      {taskMenuState && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setTaskMenuState(null)}
            aria-hidden="true"
          />
          {(() => {
            const {
              task,
              rectTop,
              rectBottom,
              rectRight,
              isSubtask,
              hasSubtasks,
              prevTopTask,
              prevParentLastSub,
              parentTaskId,
              canMoveUp,
              canMoveDown,
            } = taskMenuState;
            const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
            const viewportW = typeof window !== 'undefined' ? window.innerWidth : 400;
            const openAbove = viewportH - rectBottom < 260 && rectTop > 260;

            return (
              <div
                role="menu"
                aria-label={`Actions for ${task.title}`}
                style={{
                  position: 'fixed',
                  right: Math.max(12, viewportW - rectRight),
                  top: openAbove ? undefined : rectBottom + 6,
                  bottom: openAbove ? viewportH - rectTop + 6 : undefined,
                }}
                className="z-50 w-52 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#1D212B] shadow-2xl py-1.5 text-xs"
              >
                {!isSubtask && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setSubtaskParentId(subtaskParentId === task.id ? null : task.id);
                      setSubtaskTitle('');
                      setTaskMenuState(null);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>Add subtask</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    openEditModal(task);
                    setTaskMenuState(null);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Edit {isSubtask ? 'subtask' : 'task'}</span>
                </button>

                {!isSubtask && prevTopTask && !hasSubtasks && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPlaceTask({
                        taskId: task.id,
                        fromListId: task.listId,
                        targetListId: task.listId,
                        targetParentId: prevTopTask.id,
                        previousTaskId: prevParentLastSub?.id,
                      });
                      setTaskMenuState(null);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <IndentIncrease className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">Indent under previous</span>
                  </button>
                )}

                {isSubtask && parentTaskId && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onPlaceTask({
                        taskId: task.id,
                        fromListId: task.listId,
                        targetListId: task.listId,
                        targetParentId: undefined,
                        previousTaskId: parentTaskId,
                      });
                      setTaskMenuState(null);
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <IndentDecrease className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>Unindent to main task</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100 dark:border-white/[0.07]" />

                <button
                  type="button"
                  role="menuitem"
                  disabled={!canMoveUp}
                  onClick={() => {
                    onMoveTask(task, 'up');
                    setTaskMenuState(null);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Move up</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={!canMoveDown}
                  onClick={() => {
                    onMoveTask(task, 'down');
                    setTaskMenuState(null);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Move down</span>
                </button>

                <div className="my-1 border-t border-slate-100 dark:border-white/[0.07]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onTrashTask(task);
                    setTaskMenuState(null);
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-rose-500 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Move to trash</span>
                </button>
              </div>
            );
          })()}
        </>
      )}
    </section>
  );
};
