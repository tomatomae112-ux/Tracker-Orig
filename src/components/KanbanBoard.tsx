import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Play } from 'lucide-react';
import {
  FocusItem,
  KanbanStage,
  PriorityLevel,
  ProjectTask,
} from '../types';
import { formatDueYmd } from '../utils/time';

interface KanbanBoardProps {
  tasks: Array<{ task: ProjectTask; projectTitle: string }>;
  activeFocusId: string | null;
  onMoveStage: (task: ProjectTask, stage: KanbanStage) => Promise<void>;
  onToggleComplete: (task: ProjectTask) => Promise<void>;
  onSelectFocusItem: (item: FocusItem, autoStart?: boolean) => void;
  onEditTask: (task: ProjectTask) => void;
}

const COLUMNS: Array<{
  id: KanbanStage;
  title: string;
  accent: string;
}> = [
  { id: 'todo', title: 'To Do', accent: 'text-slate-700 dark:text-slate-200' },
  { id: 'in_progress', title: 'In Progress', accent: 'text-blue-500' },
  { id: 'review', title: 'Review', accent: 'text-amber-500' },
  { id: 'done', title: 'Completed', accent: 'text-emerald-500' },
];

const CHECKBOX_RING: Record<PriorityLevel, string> = {
  high: 'border-rose-500',
  medium: 'border-amber-500',
  low: 'border-blue-500',
  none: 'border-slate-400 dark:border-slate-600',
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks,
  activeFocusId,
  onMoveStage,
  onToggleComplete,
  onSelectFocusItem,
  onEditTask,
}) => {
  const [dragOverCol, setDragOverCol] = useState<KanbanStage | null>(null);

  const topLevel = tasks.filter(({ task }) => !task.parentId && !task.deletedAt);

  const getTaskStage = (task: ProjectTask): KanbanStage => {
    if (task.status === 'completed') return 'done';
    if (task.kanbanStage && task.kanbanStage !== 'done') return task.kanbanStage;
    return 'todo';
  };

  const handleDrop = async (e: React.DragEvent, stage: KanbanStage) => {
    e.preventDefault();
    setDragOverCol(null);
    try {
      const raw = e.dataTransfer.getData('application/cadence-task');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { id: string };
      const found = topLevel.find((item) => item.task.id === parsed.id);
      if (found) {
        await onMoveStage(found.task, stage);
      }
    } catch {
      // ignore invalid drag
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {COLUMNS.map((col, colIdx) => {
        const colTasks = topLevel.filter(({ task }) => getTaskStage(task) === col.id);
        const isOver = dragOverCol === col.id;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(e, col.id)}
            className={`rounded-xl border p-3.5 bg-white dark:bg-[#171A21] min-h-[340px] flex flex-col transition-colors ${
              isOver
                ? 'border-blue-500 bg-blue-500/5'
                : 'border-slate-200/80 dark:border-white/[0.07]'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-white/[0.07]">
              <h3 className={`text-xs font-semibold ${col.accent}`}>{col.title}</h3>
              <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {colTasks.length}
              </span>
            </div>

            {colTasks.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 py-8">
                No tasks
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5 overflow-y-auto max-h-[480px]">
                {colTasks.map(({ task, projectTitle }) => {
                  const isDone = task.status === 'completed';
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
                      className={`p-3 rounded-lg border space-y-2.5 cursor-grab active:cursor-grabbing transition-colors ${
                        isSelected
                          ? 'border-blue-500/50 bg-blue-500/10'
                          : 'border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#13161D] hover:border-slate-300 dark:hover:border-white/[0.12]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task)}
                          aria-label={
                            isDone ? `Reopen ${task.title}` : `Complete ${task.title}`
                          }
                          className={`mt-0.5 w-4 h-4 rounded-sm border-2 flex items-center justify-center shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : CHECKBOX_RING[task.priority]
                          }`}
                        >
                          {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p
                            className={`text-xs font-medium leading-snug ${
                              isDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {projectTitle}
                            {task.due ? ` · ${formatDueYmd(task.due)}` : ''}
                          </p>
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-white/[0.06]">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={colIdx === 0}
                            onClick={() => onMoveStage(task, COLUMNS[colIdx - 1].id)}
                            aria-label="Move to previous column"
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] disabled:opacity-25"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={colIdx === COLUMNS.length - 1}
                            onClick={() => onMoveStage(task, COLUMNS[colIdx + 1].id)}
                            aria-label="Move to next column"
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] disabled:opacity-25"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {!isDone && (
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
                                  googleTaskListId:
                                    task.source === 'google' ? task.listId : undefined,
                                  googleTaskId:
                                    task.source === 'google' ? task.id : undefined,
                                },
                                true,
                              )
                            }
                            className="inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/15"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Focus</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
};
