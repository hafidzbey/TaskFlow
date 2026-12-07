const TOKEN_KEY = 'taskflow_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...options, headers });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new Error(
      (data && (data.error as string)) || `Request failed (${res.status})`
    );
  }
  return data as T;
}

// --- Types ---
export interface User {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}

export type Status = 'todo' | 'doing' | 'done';
export type Priority = 'low' | 'medium' | 'high';

export interface BoardSummary {
  id: string;
  name: string;
  description: string;
  emoji: string;
  ownerId: string;
  inviteCode: string;
  totalTasks: number;
  doneTasks: number;
  createdAt: string;
}

export interface Task {
  id: string;
  boardId: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  label: string;
  assigneeId: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface BoardMember {
  userId: string;
  name: string;
  email: string;
  avatarColor: string;
}

export interface Activity {
  id: string;
  actorId: string;
  actorName: string;
  actorColor: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface BoardDetail {
  board: BoardSummary;
  members: BoardMember[];
  tasks: Task[];
  activities: Activity[];
}

export interface Analytics {
  byStatus: { status: Status; count: number }[];
  byPriority: { priority: Priority; count: number }[];
  byLabel: { label: string; count: number }[];
  byMember: { userId: string; name: string; assigned: number; completed: number }[];
  trend: { day: string; completed: number }[];
}

export interface Overview {
  totals: {
    boards: number;
    tasks: number;
    done: number;
    doing: number;
    todo: number;
    overdue: number;
  };
  byPriority: { priority: Priority; count: number }[];
  completionTrend: { day: string; completed: number }[];
  perBoard: { name: string; total: number; done: number; completionRate: number }[];
}

export const STATUSES: Status[] = ['todo', 'doing', 'done'];
export const STATUS_LABELS: Record<Status, string> = {
  todo: 'To Do',
  doing: 'In Progress',
  done: 'Done',
};
export const STATUS_ACCENT: Record<Status, string> = {
  todo: 'bg-gray-400',
  doing: 'bg-brand-500',
  done: 'bg-emerald-500',
};
export const PRIORITIES: Priority[] = ['low', 'medium', 'high'];
export const LABEL_COLORS: Record<string, string> = {
  general: 'bg-gray-100 text-gray-600',
  bug: 'bg-red-100 text-red-700',
  feature: 'bg-indigo-100 text-indigo-700',
  design: 'bg-pink-100 text-pink-700',
  research: 'bg-purple-100 text-purple-700',
  docs: 'bg-teal-100 text-teal-700',
  urgent: 'bg-orange-100 text-orange-700',
};

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () => request<{ user: User }>('/auth/me'),

  listBoards: () => request<{ boards: BoardSummary[] }>('/boards'),
  overview: () => request<Overview>('/boards/overview'),
  createBoard: (body: { name: string; description?: string; emoji?: string }) =>
    request<{ board: BoardSummary }>('/boards', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getBoard: (id: string) => request<BoardDetail>(`/boards/${id}`),
  deleteBoard: (id: string) =>
    request<{ deleted: string }>(`/boards/${id}`, { method: 'DELETE' }),
  addMember: (id: string, email: string) =>
    request<{ added: string }>(`/boards/${id}/members`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  joinBoard: (inviteCode: string) =>
    request<{ boardId: string }>('/boards/join', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    }),

  createTask: (
    boardId: string,
    body: {
      title: string;
      description?: string;
      priority?: Priority;
      label?: string;
      assigneeId?: string | null;
      status?: Status;
    }
  ) =>
    request<{ task: Task }>(`/boards/${boardId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTask: (
    boardId: string,
    taskId: string,
    body: Partial<{
      title: string;
      description: string;
      priority: Priority;
      label: string;
      assigneeId: string | null;
      status: Status;
      position: number;
    }>
  ) =>
    request<{ task: Task }>(`/boards/${boardId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  reorderTasks: (boardId: string, status: Status, order: string[]) =>
    request<{ tasks: Task[] }>(`/boards/${boardId}/tasks/reorder`, {
      method: 'POST',
      body: JSON.stringify({ status, order }),
    }),
  deleteTask: (boardId: string, taskId: string) =>
    request<{ deleted: string }>(
      `/boards/${boardId}/tasks/${taskId}`,
      { method: 'DELETE' }
    ),
  analytics: (boardId: string) =>
    request<Analytics>(`/boards/${boardId}/analytics`),
};
