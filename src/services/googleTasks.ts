import { ProjectFolder, ProjectTask } from '../types';
import { formatManilaOffsetIso, getYmdFromIso, toGoogleTaskDueIso } from '../utils/time';

const TASKS_BASE = 'https://tasks.googleapis.com/tasks/v1';

export class TasksApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'TasksApiError';
    this.status = status;
  }
}

async function parseError(res: Response, fallback: string): Promise<TasksApiError> {
  let msg = `${fallback} (${res.status})`;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      msg = body.error.message;
    }
  } catch {
    // ignore parse failure
  }
  return new TasksApiError(msg, res.status);
}

function mapGoogleTask(t: Record<string, unknown>, listId: string): ProjectTask {
  const rawNotes = typeof t.notes === 'string' && t.notes.length > 0 ? t.notes : undefined;
  const status = t.status === 'completed' ? 'completed' : 'needsAction';
  return {
    id: String(t.id ?? ''),
    listId,
    title: String(t.title || 'Untitled task'),
    notes: rawNotes,
    due: getYmdFromIso(typeof t.due === 'string' ? t.due : undefined),
    status,
    completedAt: typeof t.completed === 'string' ? t.completed : undefined,
    parentId: typeof t.parent === 'string' ? t.parent : undefined,
    position: typeof t.position === 'string' ? t.position : undefined,
    priority: 'none',
    kanbanStage: status === 'completed' ? 'done' : 'todo',
    source: 'google',
    updatedAt: typeof t.updated === 'string' ? t.updated : undefined,
  };
}

export async function fetchAllProjectFolders(accessToken: string): Promise<ProjectFolder[]> {
  const listsRes = await fetch(`${TASKS_BASE}/users/@me/lists?maxResults=100`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listsRes.ok) {
    throw await parseError(listsRes, 'Unable to load Google Tasks lists');
  }

  const listsData = await listsRes.json();
  const rawLists = Array.isArray(listsData.items)
    ? (listsData.items as Array<Record<string, unknown>>)
    : [];

  const folders = await Promise.all(
    rawLists.map(async (list): Promise<ProjectFolder> => {
      const listId = String(list.id ?? '');
      const title = String(list.title || 'Untitled List');

      const tasksRes = await fetch(
        `${TASKS_BASE}/lists/${encodeURIComponent(
          listId,
        )}/tasks?showCompleted=true&showHidden=true&maxResults=100`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      if (!tasksRes.ok) {
        if (tasksRes.status === 401) {
          throw await parseError(tasksRes, 'Google sign-in expired');
        }
        return {
          id: listId,
          title,
          source: 'google',
          tasks: [],
          updatedAt: typeof list.updated === 'string' ? list.updated : undefined,
        };
      }

      const tasksData = await tasksRes.json();
      const rawTasks = Array.isArray(tasksData.items)
        ? (tasksData.items as Array<Record<string, unknown>>)
        : [];

      const tasks: ProjectTask[] = rawTasks
        .filter((t) => !t.deleted)
        .map((t) => mapGoogleTask(t, listId))
        .sort((a, b) => (a.position || '').localeCompare(b.position || ''));

      return {
        id: listId,
        title,
        source: 'google',
        tasks,
        updatedAt: typeof list.updated === 'string' ? list.updated : undefined,
      };
    }),
  );

  return folders;
}

export async function createGoogleTaskList(
  accessToken: string,
  title: string,
): Promise<ProjectFolder> {
  const res = await fetch(`${TASKS_BASE}/users/@me/lists`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!res.ok) {
    throw await parseError(res, 'Unable to create Google Tasks list');
  }

  const data = await res.json();
  return {
    id: String(data.id ?? ''),
    title: String(data.title || title),
    source: 'google',
    tasks: [],
    updatedAt: typeof data.updated === 'string' ? data.updated : undefined,
  };
}

export async function renameGoogleTaskList(
  accessToken: string,
  taskListId: string,
  title: string,
): Promise<void> {
  const res = await fetch(`${TASKS_BASE}/users/@me/lists/${encodeURIComponent(taskListId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!res.ok) {
    throw await parseError(res, 'Unable to rename Google Tasks list');
  }
}

export async function createGoogleTask(
  accessToken: string,
  taskListId: string,
  input: {
    title: string;
    notes?: string;
    due?: string;
    parentId?: string;
    status?: 'needsAction' | 'completed';
  },
): Promise<ProjectTask> {
  const params = new URLSearchParams();
  if (input.parentId) {
    params.set('parent', input.parentId);
  }
  const query = params.toString() ? `?${params.toString()}` : '';

  const body: Record<string, unknown> = {
    title: input.title,
    status: input.status || 'needsAction',
  };
  if (input.notes && input.notes.trim().length > 0) {
    body.notes = input.notes.trim();
  }
  if (input.due) {
    body.due = toGoogleTaskDueIso(input.due);
  }

  const res = await fetch(
    `${TASKS_BASE}/lists/${encodeURIComponent(taskListId)}/tasks${query}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) {
    throw await parseError(res, 'Unable to create task in Google Tasks');
  }

  const data = await res.json();
  return mapGoogleTask(data, taskListId);
}

export async function updateGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  updates: {
    title?: string;
    notes?: string | null;
    due?: string | null;
    status?: 'needsAction' | 'completed';
  },
): Promise<ProjectTask> {
  const body: Record<string, unknown> = {};
  if (updates.title !== undefined) {
    body.title = updates.title;
  }
  if (updates.notes !== undefined) {
    body.notes = updates.notes ?? '';
  }
  if (updates.due !== undefined) {
    body.due = updates.due ? toGoogleTaskDueIso(updates.due) : null;
  }
  if (updates.status !== undefined) {
    body.status = updates.status;
    body.completed =
      updates.status === 'completed' ? formatManilaOffsetIso(new Date()) : null;
  }

  const res = await fetch(
    `${TASKS_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) {
    throw await parseError(res, 'Unable to update task in Google Tasks');
  }

  const data = await res.json();
  return mapGoogleTask(data, taskListId);
}

export async function moveGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  options: { parentId?: string; previousTaskId?: string },
): Promise<ProjectTask> {
  const params = new URLSearchParams();
  if (options.parentId) params.set('parent', options.parentId);
  if (options.previousTaskId) params.set('previous', options.previousTaskId);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(
    `${TASKS_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(
      taskId,
    )}/move${query}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    throw await parseError(res, 'Unable to reorder task in Google Tasks');
  }

  const data = await res.json();
  return mapGoogleTask(data, taskListId);
}

export async function moveGoogleTaskAcrossLists(
  accessToken: string,
  fromListId: string,
  toListId: string,
  task: ProjectTask,
  subtasks: ProjectTask[],
  updates: {
    title: string;
    due?: string;
    notes?: string;
  },
  newParentId?: string,
): Promise<ProjectTask> {
  const createdParent = await createGoogleTask(accessToken, toListId, {
    title: updates.title,
    notes: updates.notes,
    due: updates.due,
    status: task.status,
    parentId: newParentId,
  });

  if (!newParentId) {
    for (const sub of subtasks) {
      await createGoogleTask(accessToken, toListId, {
        title: sub.title,
        notes: sub.notes,
        due: sub.due,
        status: sub.status,
        parentId: createdParent.id,
      });
    }
  }

  await deleteGoogleTask(accessToken, fromListId, task.id);
  return createdParent;
}

export async function deleteGoogleTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
): Promise<void> {
  const res = await fetch(
    `${TASKS_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    throw await parseError(res, 'Unable to delete task from Google Tasks');
  }
}
