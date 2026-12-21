import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns2,
  Columns3,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Folder,
  FolderKanban,
  FolderOpen,
  Grid2X2,
  Grid3X3,
  GripVertical,
  Hash,
  Hourglass,
  Layers,
  LayoutDashboard,
  Plus,
  Settings,
  Sun,
  Sunrise,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppTab,
  CalendarViewMode,
  CountdownAccent,
  FolderGroup,
  ProjectFolder,
  ProjectTask,
  SidebarFilter,
  TaskWorkspaceView,
} from '../types';
import { getLocalOffsetYmd, getLocalTodayYmd, useEscapeKey } from '../utils/time';

interface LocalCalendarEntry {
  id: string;
  summary: string;
  backgroundColor?: string;
}

interface SidebarProps {
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  activeTab: AppTab;
  calendarViewMode: CalendarViewMode;
  taskViewMode: TaskWorkspaceView;
  folderGroups: FolderGroup[];
  projects: ProjectFolder[];
  trashedCount: number;
  calendars?: LocalCalendarEntry[];
  hiddenCalendarIds?: Record<string, boolean>;
  activeFilter: SidebarFilter;
  habitSubView?: 'all' | 'board' | 'matrix';
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
  onSelectTab: (tab: AppTab) => void;
  onOpenHabitsSubView?: (view: 'all' | 'board' | 'matrix') => void;
  onOpenCalendarMode: (mode: CalendarViewMode) => void;
  onSelectFilter: (filter: SidebarFilter, viewOverride?: TaskWorkspaceView) => void;
  onToggleCalendarVisibility: (calendarId: string) => void;
  onDropTaskToProject: (taskId: string, fromListId: string, toListId: string) => void;
  onReorderFolderGroup: (draggedGroupId: string, targetGroupId: string) => void;
  onMoveProjectToPosition: (
    projectId: string,
    targetGroupId: string | null,
    targetProjectId?: string,
  ) => void;
  onOpenNewProject: () => void;
}

const FOLDER_ICON_COLOR: Record<CountdownAccent, string> = {
  indigo: 'text-indigo-400',
  blue: 'text-blue-400',
  emerald: 'text-emerald-400',
  amber: 'text-amber-400',
  rose: 'text-rose-400',
  violet: 'text-violet-400',
};

const PROJECT_COLORS = [
  'text-blue-400',
  'text-emerald-400',
  'text-amber-400',
  'text-violet-400',
  'text-rose-400',
  'text-indigo-400',
];

type DragMode =
  | { kind: 'group'; groupId: string }
  | { kind: 'project'; projectId: string; sourceGroupId: string | null }
  | null;

export const Sidebar: React.FC<SidebarProps> = ({
  isDesktopOpen,
  isMobileOpen,
  activeTab,
  calendarViewMode,
  taskViewMode,
  folderGroups,
  projects,
  trashedCount,
  calendars = [],
  hiddenCalendarIds = {},
  activeFilter,
  habitSubView = 'all',
  onCloseDesktop,
  onCloseMobile,
  onSelectTab,
  onOpenHabitsSubView,
  onOpenCalendarMode,
  onSelectFilter,
  onToggleCalendarVisibility,
  onDropTaskToProject,
  onReorderFolderGroup,
  onMoveProjectToPosition,
  onOpenNewProject,
}) => {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [calendarsExpanded, setCalendarsExpanded] = useState(false);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);

  useEscapeKey(isMobileOpen, onCloseMobile);

  const todayYmd = getLocalTodayYmd();
  const tomorrowYmd = getLocalOffsetYmd(1);
  const next7Ymd = getLocalOffsetYmd(7);

  const { todayCount, tomorrowCount, next7Count, allOpenCount, completedCount, tagsMap } =
    useMemo(() => {
      let todayC = 0;
      let tomorrowC = 0;
      let next7C = 0;
      let openC = 0;
      let doneC = 0;
      const tMap = new Map<string, number>();

      for (const proj of projects) {
        for (const t of proj.tasks) {
          if (t.deletedAt) continue;
          if (t.status === 'completed') {
            doneC += 1;
            continue;
          }
          openC += 1;
          if (t.due === todayYmd) todayC += 1;
          if (t.due === tomorrowYmd) tomorrowC += 1;
          if (t.due && t.due >= todayYmd && t.due <= next7Ymd) next7C += 1;
          if (t.tags) {
            for (const tag of t.tags) {
              tMap.set(tag, (tMap.get(tag) || 0) + 1);
            }
          }
        }
      }
      return {
        todayCount: todayC,
        tomorrowCount: tomorrowC,
        next7Count: next7C,
        allOpenCount: openC,
        completedCount: doneC,
        tagsMap: Array.from(tMap.entries()).sort((a, b) => b[1] - a[1]),
      };
    }, [projects, todayYmd, tomorrowYmd, next7Ymd]);

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  if (!isDesktopOpen && !isMobileOpen) return null;

  const assignedProjectIds = new Set(folderGroups.flatMap((g) => g.projectIds));
  const ungroupedProjects = projects.filter((p) => !assignedProjectIds.has(p.id));

  const isTaskFilterActive = (candidate: SidebarFilter) => {
    if (activeTab !== 'tasks' || candidate.type !== activeFilter.type) return false;
    if (candidate.type === 'folder' && activeFilter.type === 'folder') {
      return candidate.folderId === activeFilter.folderId;
    }
    if (candidate.type === 'folderGroup' && activeFilter.type === 'folderGroup') {
      return candidate.groupId === activeFilter.groupId;
    }
    if (candidate.type === 'tag' && activeFilter.type === 'tag') {
      return (candidate.tag || '') === (activeFilter.tag || '');
    }
    return true;
  };

  const resetDrag = () => {
    setDragMode(null);
    setDropTargetKey(null);
  };

  const hasDragType = (e: React.DragEvent, mimeType: string) =>
    Array.from(e.dataTransfer.types || []).includes(mimeType);

  const handleDropOnFolderGroup = (e: React.DragEvent, targetGroupId: string) => {
    e.preventDefault();
    e.stopPropagation();

    const groupPayload = e.dataTransfer.getData('application/cadence-folder-group');
    if (groupPayload) {
      try {
        const { groupId } = JSON.parse(groupPayload) as { groupId: string };
        if (groupId && groupId !== targetGroupId) {
          onReorderFolderGroup(groupId, targetGroupId);
        }
      } catch {
        // ignore invalid payload
      }
      resetDrag();
      return;
    }

    const projectPayload = e.dataTransfer.getData('application/cadence-project');
    if (projectPayload) {
      try {
        const { projectId } = JSON.parse(projectPayload) as { projectId: string };
        if (projectId) {
          onMoveProjectToPosition(projectId, targetGroupId);
          setCollapsedGroups((prev) => ({ ...prev, [targetGroupId]: false }));
        }
      } catch {
        // ignore invalid payload
      }
      resetDrag();
      return;
    }

    resetDrag();
  };

  const handleDropOnProjectRow = (
    e: React.DragEvent,
    targetProjectId: string,
    targetGroupId: string | null,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const projectPayload = e.dataTransfer.getData('application/cadence-project');
    if (projectPayload) {
      try {
        const { projectId } = JSON.parse(projectPayload) as { projectId: string };
        if (projectId && projectId !== targetProjectId) {
          onMoveProjectToPosition(projectId, targetGroupId, targetProjectId);
        }
      } catch {
        // ignore invalid payload
      }
      resetDrag();
      return;
    }

    const taskPayload = e.dataTransfer.getData('application/cadence-task');
    if (taskPayload) {
      try {
        const parsed = JSON.parse(taskPayload) as Pick<ProjectTask, 'id' | 'listId'>;
        if (parsed.id && parsed.listId && parsed.listId !== targetProjectId) {
          onDropTaskToProject(parsed.id, parsed.listId, targetProjectId);
        }
      } catch {
        // ignore invalid payload
      }
    }
    resetDrag();
  };

  const handleDropToTopLevel = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const projectPayload = e.dataTransfer.getData('application/cadence-project');
    if (projectPayload) {
      try {
        const { projectId } = JSON.parse(projectPayload) as { projectId: string };
        if (projectId) {
          onMoveProjectToPosition(projectId, null);
        }
      } catch {
        // ignore invalid payload
      }
    }
    resetDrag();
  };

  const navItemClass = (active: boolean) =>
    `w-full min-h-[34px] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-[13px] transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium ring-1 ring-inset ring-blue-500/20'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
    }`;

  const sectionLabelClass =
    'px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide';

  const countClass = (active: boolean) =>
    `text-[11px] tabular-nums shrink-0 ${
      active ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-slate-400 dark:text-slate-500'
    }`;

  const renderProjectRow = (
    proj: ProjectFolder,
    pIdx: number,
    parentGroupId: string | null,
    indented: boolean,
  ) => {
    const openCount = proj.tasks.filter(
      (t) => t.status === 'needsAction' && !t.deletedAt,
    ).length;
    const projSelected = isTaskFilterActive({ type: 'folder', folderId: proj.id });
    const dropKey = `project:${proj.id}`;
    const isDragTarget = dropTargetKey === dropKey;
    const isBeingDragged = dragMode?.kind === 'project' && dragMode.projectId === proj.id;
    const pColor = PROJECT_COLORS[pIdx % PROJECT_COLORS.length];

    return (
      <div
        key={proj.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData(
            'application/cadence-project',
            JSON.stringify({ projectId: proj.id, sourceGroupId: parentGroupId }),
          );
          setDragMode({ kind: 'project', projectId: proj.id, sourceGroupId: parentGroupId });
        }}
        onDragEnd={resetDrag}
        onDragOver={(e) => {
          if (
            hasDragType(e, 'application/cadence-project') ||
            hasDragType(e, 'application/cadence-task')
          ) {
            e.preventDefault();
            e.stopPropagation();
            if (dropTargetKey !== dropKey) setDropTargetKey(dropKey);
          }
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (dropTargetKey === dropKey) setDropTargetKey(null);
        }}
        onDrop={(e) => handleDropOnProjectRow(e, proj.id, parentGroupId)}
        onClick={() => {
          onSelectFilter(
            { type: 'folder', folderId: proj.id },
            activeFilter.type === 'trash' || activeFilter.type === 'completed' ? 'list' : undefined,
          );
          if (isMobileOpen) onCloseMobile();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectFilter(
              { type: 'folder', folderId: proj.id },
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? 'list'
                : undefined,
            );
            if (isMobileOpen) onCloseMobile();
          }
        }}
        className={`group w-full min-h-[34px] ${
          indented ? 'px-2.5 text-[12.5px]' : 'px-2.5 text-[13px]'
        } py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors whitespace-nowrap cursor-pointer ${
          isBeingDragged ? 'opacity-40' : ''
        } ${
          isDragTarget
            ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-inset ring-blue-500/50'
            : projSelected
              ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium ring-1 ring-inset ring-blue-500/20'
              : indented
                ? 'text-slate-600 dark:text-slate-300/90 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <GripVertical
            className="w-3 h-3 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 cursor-grab"
            aria-hidden="true"
          />
          <FolderKanban
            className={`${indented ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0 ${pColor}`}
            aria-hidden="true"
          />
          <span className="truncate">{proj.title}</span>
        </span>
        <span className={countClass(projSelected)}>{openCount}</span>
      </div>
    );
  };

  const renderNavBody = (isMobileDrawer: boolean) => (
    <div className="h-full flex flex-col bg-white dark:bg-[#171A21] border-r border-slate-200/80 dark:border-white/[0.07] w-64 shrink-0 overflow-y-auto select-none">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between shrink-0">
        <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
          Workspace
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isMobileDrawer) {
              onCloseMobile();
            } else {
              onCloseDesktop();
            }
          }}
          aria-label="Close sidebar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* SECTION 1: Time Views */}
      <div className="px-2.5 py-2.5 space-y-0.5">
        <p className={sectionLabelClass}>Time Views</p>

        <button
          type="button"
          onClick={() => {
            onSelectTab('dashboard');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'dashboard')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <LayoutDashboard className="w-4 h-4 text-blue-500 shrink-0" aria-hidden="true" />
            <span className="truncate">Dashboard</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFilter(
              { type: 'today' },
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? 'list'
                : undefined,
            );
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'today' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Sun className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            <span className="truncate">Today</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'today' }))}>{todayCount}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFilter(
              { type: 'tomorrow' },
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? 'list'
                : undefined,
            );
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'tomorrow' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Sunrise className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Tomorrow</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'tomorrow' }))}>
            {tomorrowCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFilter(
              { type: 'next7' },
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? 'list'
                : undefined,
            );
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'next7' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <CalendarDays className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Next 7 Days</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'next7' }))}>{next7Count}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenCalendarMode('week');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'calendar' && calendarViewMode === 'week')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <CalendarRange className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Week</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenCalendarMode('month');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'calendar' && calendarViewMode === 'month')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Calendar className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Month</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenCalendarMode('year');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'calendar' && calendarViewMode === 'year')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Calendar className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Year</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('analytics');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'analytics')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Summary</span>
          </span>
        </button>

        {calendars.length > 0 && (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setCalendarsExpanded((v) => !v)}
              className="w-full min-h-[30px] px-2.5 py-1 rounded-lg flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                {calendarsExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">Calendars</span>
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                {calendars.length}
              </span>
            </button>

            {calendarsExpanded && (
              <div className="pl-4 pt-0.5 space-y-0.5">
                {calendars.map((cal) => {
                  const isHidden = Boolean(hiddenCalendarIds[cal.id]);
                  const color = cal.backgroundColor || '#6366f1';
                  return (
                    <button
                      key={cal.id}
                      type="button"
                      onClick={() => onToggleCalendarVisibility(cal.id)}
                      className={`w-full min-h-[30px] px-2.5 py-1 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors whitespace-nowrap ${
                        isHidden
                          ? 'text-slate-400 dark:text-slate-500 hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{
                            backgroundColor: isHidden ? 'transparent' : color,
                            border: `1.5px solid ${color}`,
                          }}
                        />
                        <span className="truncate">{cal.summary}</span>
                      </span>
                      {isHidden ? (
                        <EyeOff className="w-3 h-3 shrink-0 opacity-60" />
                      ) : (
                        <Eye className="w-3 h-3 shrink-0 opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2: Folders and Categories */}
      <div className="px-2.5 py-2.5 border-t border-slate-200/70 dark:border-white/[0.06] space-y-0.5">
        <div className="px-2.5 py-1 flex items-center justify-between">
          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide">
            Folders and Categories
          </p>
          <button
            type="button"
            onClick={() => {
              onOpenNewProject();
              if (isMobileDrawer) onCloseMobile();
            }}
            title="New folder or project"
            aria-label="New folder or project"
            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* All Tasks at the top (also acts as top-level unnest drop zone when dragging a nested list) */}
        <button
          type="button"
          onDragOver={(e) => {
            if (hasDragType(e, 'application/cadence-project')) {
              e.preventDefault();
              if (dropTargetKey !== 'top-level') setDropTargetKey('top-level');
            }
          }}
          onDragLeave={() => {
            if (dropTargetKey === 'top-level') setDropTargetKey(null);
          }}
          onDrop={handleDropToTopLevel}
          onClick={() => {
            onSelectFilter(
              { type: 'all' },
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? 'list'
                : undefined,
            );
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'all' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            <span className="truncate">All Tasks</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'all' }))}>
            {allOpenCount}
          </span>
        </button>

        {/* User Folders with nested lists indented cleanly */}
        {folderGroups.map((group) => {
          const groupProjects = group.projectIds
            .map((pid) => projectById.get(pid))
            .filter((p): p is ProjectFolder => Boolean(p));
          const groupOpenCount = groupProjects.reduce(
            (sum, p) =>
              sum + p.tasks.filter((t) => t.status === 'needsAction' && !t.deletedAt).length,
            0,
          );
          const isCollapsed = collapsedGroups[group.id] ?? false;
          const groupSelected = isTaskFilterActive({
            type: 'folderGroup',
            groupId: group.id,
          });
          const iconColor = FOLDER_ICON_COLOR[group.accent] || 'text-indigo-400';
          const groupDropKey = `group:${group.id}`;
          const isDropGroup = dropTargetKey === groupDropKey;
          const isDraggingThisGroup =
            dragMode?.kind === 'group' && dragMode.groupId === group.id;

          return (
            <div key={group.id} className="space-y-0.5">
              <div
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData(
                    'application/cadence-folder-group',
                    JSON.stringify({ groupId: group.id }),
                  );
                  setDragMode({ kind: 'group', groupId: group.id });
                }}
                onDragEnd={resetDrag}
                onDragOver={(e) => {
                  if (
                    hasDragType(e, 'application/cadence-folder-group') ||
                    hasDragType(e, 'application/cadence-project')
                  ) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dropTargetKey !== groupDropKey) setDropTargetKey(groupDropKey);
                  }
                }}
                onDragLeave={(e) => {
                  e.stopPropagation();
                  if (dropTargetKey === groupDropKey) setDropTargetKey(null);
                }}
                onDrop={(e) => handleDropOnFolderGroup(e, group.id)}
                className={`group flex items-center justify-between rounded-lg pr-2.5 min-h-[34px] transition-colors ${
                  isDraggingThisGroup ? 'opacity-40' : ''
                } ${
                  isDropGroup
                    ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400 ring-1 ring-inset ring-blue-500/50'
                    : groupSelected
                      ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium ring-1 ring-inset ring-blue-500/20'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCollapsedGroups((prev) => ({ ...prev, [group.id]: !isCollapsed }));
                  }}
                  aria-label={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
                  className="p-1.5 pl-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectFilter({ type: 'folderGroup', groupId: group.id });
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  className="flex-1 min-w-0 py-1.5 flex items-center justify-between gap-2 text-[13px] text-left whitespace-nowrap"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {isCollapsed ? (
                      <Folder className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                    ) : (
                      <FolderOpen
                        className={`w-4 h-4 shrink-0 ${iconColor}`}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{group.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <GripVertical
                      className="w-3 h-3 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab"
                      aria-hidden="true"
                    />
                    <span className={countClass(groupSelected)}>{groupOpenCount}</span>
                  </span>
                </button>
              </div>

              {!isCollapsed && groupProjects.length > 0 && (
                <div className="pl-5 space-y-0.5">
                  {groupProjects.map((proj, pIdx) =>
                    renderProjectRow(proj, pIdx, group.id, true),
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Top-level Task Lists (outside folders) */}
        {ungroupedProjects.map((proj, pIdx) => renderProjectRow(proj, pIdx, null, false))}

        {/* Drop Zone to move a nested task list out to top level */}
        {dragMode?.kind === 'project' && dragMode.sourceGroupId !== null && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (dropTargetKey !== 'top-level-zone') setDropTargetKey('top-level-zone');
            }}
            onDragLeave={() => {
              if (dropTargetKey === 'top-level-zone') setDropTargetKey(null);
            }}
            onDrop={handleDropToTopLevel}
            className={`mt-1 px-3 py-2 rounded-lg border border-dashed text-[11px] text-center transition-colors ${
              dropTargetKey === 'top-level-zone'
                ? 'border-blue-500 bg-blue-500/15 text-blue-500 dark:text-blue-400'
                : 'border-slate-300 dark:border-white/[0.12] text-slate-400 dark:text-slate-500'
            }`}
          >
            Drop here to move out of folder
          </div>
        )}
      </div>

      {/* SECTION 3: Planning and Tracking */}
      <div className="px-2.5 py-2.5 border-t border-slate-200/70 dark:border-white/[0.06] space-y-0.5">
        <p className={sectionLabelClass}>Planning and Tracking</p>

        <button
          type="button"
          onClick={() => {
            onSelectTab('matrix');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'matrix')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Grid2X2 className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Eisenhower Matrix</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            const targetFilter =
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? { type: 'all' as const }
                : activeFilter;
            onSelectFilter(targetFilter, 'kanban');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'tasks' && taskViewMode === 'kanban')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Columns3 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Kanban Board</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            const targetFilter =
              activeFilter.type === 'trash' || activeFilter.type === 'completed'
                ? { type: 'all' as const }
                : activeFilter;
            onSelectFilter(targetFilter, 'timeline');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'tasks' && taskViewMode === 'timeline')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <CalendarClock className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Task Timeline</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('habit_matrix');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'habit_matrix' || (activeTab === 'habits' && habitSubView === 'matrix'))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Grid3X3 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Habit Matrix</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('timer');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'timer')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Timer className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Focus Timer</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenHabitsSubView) {
              onOpenHabitsSubView('all');
            } else {
              onSelectTab('habits');
            }
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'habits' && habitSubView !== 'matrix')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Flame className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Habits</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('countdowns');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'countdowns')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Hourglass className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Countdowns</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('split');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'split')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Columns2 className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Split View</span>
          </span>
        </button>
      </div>

      {/* SECTION 4: System and Archive */}
      <div className="mt-auto px-2.5 py-2.5 border-t border-slate-200/70 dark:border-white/[0.06] space-y-0.5">
        <p className={sectionLabelClass}>System and Archive</p>

        <div className="space-y-0.5">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectFilter(
                  { type: 'tag' },
                  activeFilter.type === 'trash' || activeFilter.type === 'completed'
                    ? 'list'
                    : undefined,
                );
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(isTaskFilterActive({ type: 'tag' }))}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Hash className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
                <span className="truncate">Tags</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {tagsMap.length > 0 && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={tagsExpanded ? 'Collapse tags' : 'Expand tags'}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTagsExpanded((v) => !v);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        setTagsExpanded((v) => !v);
                      }
                    }}
                    className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-white/[0.08] text-slate-400"
                  >
                    {tagsExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </span>
                )}
                <span className={countClass(isTaskFilterActive({ type: 'tag' }))}>
                  {tagsMap.length}
                </span>
              </span>
            </button>
          </div>

          {tagsExpanded && tagsMap.length > 0 && (
            <div className="pl-6 space-y-0.5">
              {tagsMap.slice(0, 6).map(([tagName, count]) => {
                const activeTag = isTaskFilterActive({ type: 'tag', tag: tagName });
                return (
                  <button
                    key={tagName}
                    type="button"
                    onClick={() => {
                      onSelectFilter(
                        { type: 'tag', tag: tagName },
                        activeFilter.type === 'trash' || activeFilter.type === 'completed'
                          ? 'list'
                          : undefined,
                      );
                      if (isMobileDrawer) onCloseMobile();
                    }}
                    className={`w-full min-h-[28px] px-2.5 py-1 rounded-md flex items-center justify-between gap-2 text-xs transition-colors whitespace-nowrap ${
                      activeTag
                        ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="truncate">#{tagName}</span>
                    <span className="text-[11px] tabular-nums opacity-75 shrink-0">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectFilter({ type: 'completed' }, 'list');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'completed' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
            <span className="truncate">Completed</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'completed' }))}>
            {completedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectFilter({ type: 'trash' }, 'list');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(isTaskFilterActive({ type: 'trash' }))}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Trash2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Trash</span>
          </span>
          <span className={countClass(isTaskFilterActive({ type: 'trash' }))}>{trashedCount}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('settings');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={navItemClass(activeTab === 'settings')}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Settings className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Settings</span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {isDesktopOpen && (
        <aside
          aria-label="Workspace navigation"
          className="hidden lg:block sticky top-14 h-[calc(100vh-3.5rem)]"
        >
          {renderNavBody(false)}
        </aside>
      )}

      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside aria-label="Workspace navigation" className="relative z-50 h-full">
            {renderNavBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
