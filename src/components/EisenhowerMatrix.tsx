import React, { useState } from 'react';
import { Check, Play } from 'lucide-react';
import {
  EisenhowerQuadrant,
  FocusItem,
  PriorityLevel,
  ProjectFolder,
  ProjectTask,
} from '../types';
import { formatDueYmd, resolveTaskDueBucket, resolveTaskQuadrant } from '../utils/time';

interface EisenhowerMatrixProps {
  tasks: Array<{ task: ProjectTask; projectTitle: string }>;
  activeFocusId: string | null;
  onMoveQuadrant: (task: ProjectTask, targetQuadrant: EisenhowerQuadrant) => Promise<void>;
  onToggleComplete: (task: ProjectTask) => Promise<void>;
  onSelectFocusItem: (item: FocusItem, autoStart?: boolean) => void;
  onEditTask: (task: ProjectTask) => void;
}

const QUADRANTS: Array<{
  id: EisenhowerQuadrant;
  title: string;
  subtitle: string;
  targetPriority: PriorityLevel;
  accentText: string;
  ring: string;
}> = [
  {
    id: 'q1',
    title: 'Urgent & Important',
    subtitle: 'Do first · High priority',
    targetPriority: 'high',
    accentText: 'text-rose-400',
    ring: 'border-rose-500/30',
  },
  {
    id: 'q2',
    title: 'Not Urgent & Important',
    subtitle: 'Schedule · Medium priority',
    targetPriority: 'medium',
    accentText: 'text-amber-400',
    ring: 'border-amber-500/30',
  },
  {
    id: 'q3',
    title: 'Urgent & Unimportant',
    subtitle: 'Delegate · Low priority',
    targetPriority: 'low',
    accentText: 'text-blue-400',
    ring: 'border-blue-500/30',
  },
  {
    id: 'q4',
    title: 'Not Urgent & Unimportant',
    subtitle: 'Eliminate / Later · No priority',
    targetPriority: 'none',
    accentText: 'text-slate-500 dark:text-slate-400',
    ring: 'border-slate-700',
  },
];

const DUE_GROUPS: Array<{
  key: 'overdue' | 'next7' | 'later' | 'nodate';
  label: string;
  textClass: string;
}> = [
  { key: 'overdue', label: 'Overdue', textClass: 'text-rose-500 dark:text-rose-400' },
  { key: 'next7', label: 'Next 7 Days', textClass: 'text-blue-500 dark:text-blue-400' },
  { key: 'later', label: 'Later', textClass: 'text-slate-500 dark:text-slate-400' },
  { key: 'nodate', label: 'No Date', textClass: 'text-slate-400 dark:text-slate-500' },
];

const CHECKBOX_RING: Record<PriorityLevel, string> = {
  high: 'border-rose-500',
  medium: 'border-amber-500',
  low: 'border-blue-500',
  none: 'border-slate-400 dark:border-slate-600',
};

export const EisenhowerMatrix: React.FC<EisenhowerMatrixProps> = ({
  tasks,
  activeFocusId,
  onMoveQuadrant,
  onToggleComplete,
  onSelectFocusItem,
  onEditTask,
}) => {
  const [dragOverQuad, setDragOverQuad] = useState<EisenhowerQuadrant | null>(null);

  const openTasks = tasks.filter(
    ({ task }) => !task.parentId && task.status === 'needsAction' && !task.deletedAt,
  );

  const handleDrop = async (e: React.DragEvent, quad: EisenhowerQuadrant) => {
    e.preventDefault();
    setDragOverQuad(null);
    try {
      const raw = e.dataTransfer.getData('application/cadence-task');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id: string };
      const found = openTasks.find((item) => item.task.id === parsed.id);
      if (found) {
        await onMoveQuadrant(found.task, quad);
      }
    } catch {
      // ignore invalid drag
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {QUADRANTS.map((q) => {
        const qTasks = openTasks.filter(
          ({ task }) => resolveTaskQuadrant(task) === q.id,
        );
        const isOver = dragOverQuad === q.id;

        return (
          <div
            key={q.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverQuad(q.id);
            }}
            onDragLeave={() => setDragOverQuad(null)}
            onDrop={(e) => handleDrop(e, q.id)}
            className={`rounded-xl border p-4 bg-white dark:bg-[#171A21] min-h-[270px] flex flex-col transition-colors ${
              isOver
                ? 'border-blue-500 bg-blue-500/5'
                : 'border-slate-200/80 dark:border-white/[0.07]'
            }`}
          >
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/[0.07]">
              <div>
                <h3 className={`text-sm font-semibold ${q.accentText}`}>{q.title}</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {q.subtitle}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {qTasks.length}
              </span>
            </div>

            {qTasks.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 py-8">
                Empty
              </div>
            ) : (
              <div className="mt-3 space-y-3 overflow-y-auto max-h-[340px] pr-0.5">
                {DUE_GROUPS.map((group) => {
                  const grouped = qTasks.filter(
                    ({ task }) => resolveTaskDueBucket(task.due) === group.key,
                  );
                  if (grouped.length === 0) return null;

                  return (
                    <div key={group.key} className="space-y-1.5">
                      <p className={`text-[11px] font-semibold ${group.textClass}`}>
                        {group.label} · {grouped.length}
                      </p>
                      <ul className="space-y-1.5">
                        {grouped.map(({ task, projectTitle }) => {
                          const isSelected = activeFocusId === `${task.source}:${task.id}`;
                          return (
                            <li
                              key={task.id}
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData(
                                  'application/cadence-task',
                                  JSON.stringify({ id: task.id, listId: task.listId }),
                                );
                              }}
                              className={`min-h-[46px] p-3 rounded-lg border flex items-center justify-between gap-2.5 cursor-grab active:cursor-grabbing transition-colors ${
                                isSelected
                                  ? 'border-blue-500/50 bg-blue-500/10'
                                  : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#13161D] hover:border-slate-300 dark:hover:border-white/[0.12]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => onToggleComplete(task)}
                                  aria-label={`Complete ${task.title}`}
                                  className={`mt-0.5 w-4 h-4 rounded-sm border-2 flex items-center justify-center shrink-0 hover:opacity-80 ${CHECKBOX_RING[task.priority]}`}
                                >
                                  {task.status === 'completed' && (
                                    <Check className="w-2.5 h-2.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {task.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {projectTitle}
                                    {task.due ? ` · ${formatDueYmd(task.due)}` : ''}
                                  </p>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <select
                                  aria-label={`Move ${task.title} to quadrant`}
                                  value={q.id}
                                  onChange={(e) =>
                                    onMoveQuadrant(
                                      task,
                                      e.target.value as EisenhowerQuadrant,
                                    )
                                  }
                                  className="px-1.5 py-1 rounded bg-transparent border border-slate-200 dark:border-white/[0.08] text-[10px] text-slate-500 dark:text-slate-400"
                                >
                                  <option value="q1">Q1</option>
                                  <option value="q2">Q2</option>
                                  <option value="q3">Q3</option>
                                  <option value="q4">Q4</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectFocusItem(
                                      {
                                        id: `${task.source}:${task.id}`,
                                        title: task.title,
                                        projectLabel: projectTitle,
                                        source:
                                          task.source === 'google'
                                            ? 'google-task'
                                            : 'custom-task',
                                        priority: task.priority,
                                        category: task.category,
                                        tags: task.tags,
                                        plannedDurationMin: task.plannedDurationMin,
                                        googleTaskListId:
                                          task.source === 'google' ? task.listId : undefined,
                                        googleTaskId:
                                          task.source === 'google' ? task.id : undefined,
                                      },
                                      true,
                                    )
                                  }
                                  title="Focus timer"
                                  aria-label={`Start focus timer for ${task.title}`}
                                  className="p-1.5 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-500/15"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
