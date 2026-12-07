import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  api,
  STATUSES,
  STATUS_LABELS,
  STATUS_ACCENT,
  PRIORITIES,
  LABEL_COLORS,
  type BoardDetail,
  type Task,
  type Status,
  type Priority,
  type Analytics,
} from '../lib/api';

const PRIORITY_COLORS: Record<Priority, string> = {
  high: '#f43f5e',
  medium: '#f59e0b',
  low: '#38bdf8',
};

type DragInfo = { taskId: string; fromStatus: Status } | null;

export default function Board() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<BoardDetail | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddTask, setShowAddTask] = useState<Status | null>(null);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [drag, setDrag] = useState<DragInfo>(null);
  const [dragOverStatus, setDragOverStatus] = useState<Status | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'medium' as Priority,
    label: 'general',
    assigneeId: '',
  });

  const loadAll = useCallback(async () => {
    if (!id) return;
    try {
      const [board, stats] = await Promise.all([
        api.getBoard(id),
        api.analytics(id),
      ]);
      setData(board);
      setAnalytics(stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load board.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAll();
  }, [id, loadAll]);

  const member = (userId: string | null) =>
    userId ? data?.members.find((m) => m.userId === userId) : undefined;

  async function addTask(e: React.FormEvent, status: Status) {
    e.preventDefault();
    if (!id) return;
    setError('');
    try {
      await api.createTask(id, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        priority: taskForm.priority,
        label: taskForm.label,
        assigneeId: taskForm.assigneeId || null,
        status,
      });
      setTaskForm({
        title: '',
        description: '',
        priority: 'medium',
        label: 'general',
        assigneeId: '',
      });
      setShowAddTask(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add task.');
    }
  }

  async function moveTask(task: Task, toStatus: Status) {
    if (!id || task.status === toStatus) return;
    // Optimistic update
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id ? { ...t, status: toStatus } : t
        ),
      };
    });
    try {
      await api.updateTask(id, task.id, { status: toStatus });
      await loadAll();
    } catch {
      setError('Failed to move task.');
      await loadAll();
    }
  }

  async function deleteTask(taskId: string) {
    if (!id) return;
    try {
      await api.deleteTask(id, taskId);
      await loadAll();
    } catch {
      setError('Failed to delete task.');
    }
  }

  async function assignTask(task: Task, assigneeId: string) {
    if (!id) return;
    try {
      await api.updateTask(id, task.id, { assigneeId: assigneeId || null });
      await loadAll();
    } catch {
      setError('Failed to assign task.');
    }
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setError('');
    try {
      await api.addMember(id, memberEmail.trim());
      setMemberEmail('');
      setShowAddMember(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member.');
    }
  }

  function copyInvite() {
    if (data) navigator.clipboard.writeText(data.board.inviteCode);
  }

  // Drag & drop handlers
  function onDragStart(e: React.DragEvent, task: Task) {
    setDrag({ taskId: task.id, fromStatus: task.status });
    e.dataTransfer.effectAllowed = 'move';
  }
  function onDragOver(e: React.DragEvent, status: Status) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverStatus(status);
  }
  function onDrop(e: React.DragEvent, status: Status) {
    e.preventDefault();
    setDragOverStatus(null);
    if (!drag) return;
    const task = data?.tasks.find((t) => t.id === drag.taskId);
    if (task) moveTask(task, status);
    setDrag(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading board…
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Board not found
        </h1>
        <Link to="/dashboard" className="text-brand-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const tasksByStatus = (status: Status) =>
    data.tasks
      .filter((t) => t.status === status)
      .sort((a, b) => a.position - b.position);

  const statusPie = (analytics?.byStatus ?? []).map((s) => ({
    name: STATUS_LABELS[s.status],
    value: s.count,
  }));
  const STATUS_PIE_COLORS = ['#9ca3af', '#6366f1', '#10b981'];

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl px-2 py-1 text-gray-400 hover:text-gray-700"
              aria-label="Back"
            >
              ←
            </button>
            <span className="text-2xl">{data.board.emoji}</span>
            <div>
              <h1 className="font-display text-xl font-bold text-gray-900">
                {data.board.name}
              </h1>
              {data.board.description && (
                <p className="text-sm text-gray-500">{data.board.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button
              onClick={() => setShowAnalytics((v) => !v)}
              className="rounded-xl border border-gray-200 px-3 py-2 font-medium text-gray-700 hover:border-brand-300"
            >
              📊 Analytics
            </button>
            <button
              onClick={copyInvite}
              className="rounded-xl border border-gray-200 px-3 py-2 font-medium text-gray-700 hover:border-brand-300"
              title="Copy invite code"
            >
              Code: {data.board.inviteCode} 📋
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Members bar */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-gray-700">
              Members ({data.members.length})
            </span>
            {data.members.map((m) => (
              <div key={m.userId} className="flex items-center gap-1.5">
                <div className={`avatar-${m.avatarColor} flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold`}>
                  {m.name[0].toUpperCase()}
                </div>
                <span className="text-sm text-gray-600">{m.name}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => setShowAddMember((v) => !v)}
            className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            {showAddMember ? 'Cancel' : '+ Invite'}
          </button>
        </section>
        {showAddMember && (
          <form onSubmit={addMember} className="mb-6 flex gap-2 rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
            <input
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="teammate@email.com"
              className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Invite
            </button>
          </form>
        )}

        {/* Analytics panel */}
        {showAnalytics && analytics && (
          <section className="mb-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <h3 className="font-display text-lg font-bold text-gray-900">
              Board analytics
            </h3>
            <div className="mt-4 grid gap-6 lg:grid-cols-3">
              <div>
                <h4 className="text-sm font-medium text-gray-600">By status</h4>
                {statusPie.some((s) => s.value > 0) ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={statusPie} dataKey="value" nameKey="name" outerRadius={70}>
                        {statusPie.map((_, idx) => (
                          <Cell key={idx} fill={STATUS_PIE_COLORS[idx % 3]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-44 items-center justify-center text-sm text-gray-400">
                    No tasks yet
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-600">By priority</h4>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={analytics.byPriority}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="priority" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {analytics.byPriority.map((p) => (
                        <Cell key={p.priority} fill={PRIORITY_COLORS[p.priority]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div>
                <h4 className="text-sm font-medium text-gray-600">
                  Completions (14d)
                </h4>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={analytics.trend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="completed" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Per-member progress */}
            <div className="mt-6">
              <h4 className="text-sm font-medium text-gray-600">
                Per-member progress
              </h4>
              <ResponsiveContainer width="100%" height={Math.max(120, analytics.byMember.length * 48)}>
                <BarChart data={analytics.byMember} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="assigned" fill="#c7d2fe" name="Assigned" radius={[0, 6, 6, 0]} />
                  <Bar dataKey="completed" fill="#4f46e5" name="Completed" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Kanban columns */}
        <div className="grid gap-4 lg:grid-cols-3">
          {STATUSES.map((status) => {
            const tasks = tasksByStatus(status);
            const isDragOver = dragOverStatus === status;
            return (
              <div
                key={status}
                onDragOver={(e) => onDragOver(e, status)}
                onDragLeave={() => setDragOverStatus((s) => (s === status ? null : s))}
                onDrop={(e) => onDrop(e, status)}
                className={`flex flex-col rounded-3xl border bg-white p-4 shadow-sm transition ${
                  isDragOver
                    ? 'drop-zone-active border-brand-400'
                    : 'border-gray-100'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${STATUS_ACCENT[status]}`} />
                    <h3 className="font-display font-bold text-gray-900">
                      {STATUS_LABELS[status]}
                    </h3>
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                      {tasks.length}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowAddTask((s) => (s === status ? null : status))}
                    className="rounded-lg px-2 py-1 text-lg leading-none text-gray-400 hover:bg-brand-50 hover:text-brand-600"
                    aria-label={`Add task to ${STATUS_LABELS[status]}`}
                  >
                    +
                  </button>
                </div>

                {showAddTask === status && (
                  <form
                    onSubmit={(e) => addTask(e, status)}
                    className="mb-3 space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-3"
                  >
                    <input
                      required
                      value={taskForm.title}
                      onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                      placeholder="Task title"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
                    />
                    <input
                      value={taskForm.description}
                      onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                      placeholder="Description (optional)"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={taskForm.priority}
                        onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Priority })}
                        className="rounded-xl border border-gray-200 px-2 py-2 text-sm outline-none focus:border-brand-400"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <select
                        value={taskForm.label}
                        onChange={(e) => setTaskForm({ ...taskForm, label: e.target.value })}
                        className="rounded-xl border border-gray-200 px-2 py-2 text-sm outline-none focus:border-brand-400"
                      >
                        {Object.keys(LABEL_COLORS).map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                    <select
                      value={taskForm.assigneeId}
                      onChange={(e) => setTaskForm({ ...taskForm, assigneeId: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
                    >
                      <option value="">Unassigned</option>
                      {data.members.map((m) => (
                        <option key={m.userId} value={m.userId}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-brand-500 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                    >
                      Add task
                    </button>
                  </form>
                )}

                <div className="flex flex-1 flex-col gap-2">
                  {tasks.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-gray-200 p-4 text-center text-xs text-gray-400">
                      Drop tasks here
                    </div>
                  )}
                  {tasks.map((task) => {
                    const assignee = member(task.assigneeId);
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => onDragStart(e, task)}
                        onDragEnd={() => setDrag(null)}
                        className={`task-card cursor-grab rounded-2xl border border-gray-100 bg-white p-3 ${
                          drag?.taskId === task.id ? 'dragging' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="flex-1 text-sm font-medium text-gray-900">
                            {task.title}
                          </h4>
                          <button
                            onClick={() => deleteTask(task.id)}
                            className="rounded px-1 text-xs text-gray-300 hover:text-red-500"
                            aria-label="Delete task"
                          >
                            ✕
                          </button>
                        </div>
                        {task.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                            {task.description}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium prio-${task.priority}`}>
                            {task.priority}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${LABEL_COLORS[task.label] ?? LABEL_COLORS.general}`}>
                            {task.label}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-gray-50 pt-2">
                          <select
                            value={task.assigneeId ?? ''}
                            onChange={(e) => assignTask(task, e.target.value)}
                            className="rounded-lg border border-gray-200 bg-gray-50 px-1.5 py-1 text-xs text-gray-600 outline-none focus:border-brand-400"
                          >
                            <option value="">Unassigned</option>
                            {data.members.map((m) => (
                              <option key={m.userId} value={m.userId}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                          {assignee && (
                            <div className={`avatar-${assignee.avatarColor} flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold`}>
                              {assignee.name[0].toUpperCase()}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Activity feed */}
        <section className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <h3 className="font-display text-lg font-bold text-gray-900">
            Activity feed
          </h3>
          {data.activities.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">No activity yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.activities.map((a) => (
                <li key={a.id} className="flex items-center gap-3 text-sm">
                  <div className={`avatar-${a.actorColor} flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold`}>
                    {a.actorName[0].toUpperCase()}
                  </div>
                  <div className="flex-1 text-gray-700">
                    <span className="font-medium">{a.actorName}</span>{' '}
                    <span className="text-gray-500">{a.action}</span>{' '}
                    <span className="font-medium">"{a.target}"</span>
                    {a.detail && (
                      <span className="text-gray-400"> · {a.detail}</span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-gray-400">
                    {new Date(a.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
