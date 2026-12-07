import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  api,
  getToken,
  setToken,
  type User,
  type BoardSummary,
} from '../lib/api';

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', emoji: '📋', description: '' });
  const [joinCode, setJoinCode] = useState('');
  const [message, setMessage] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [me, boardData] = await Promise.all([api.me(), api.listBoards()]);
      setUser(me.user);
      setBoards(boardData.boards);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) {
      navigate('/login');
      return;
    }
    loadAll();
  }, [loadAll, navigate]);

  async function createBoard(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const { board } = await api.createBoard({
        name: form.name.trim(),
        emoji: form.emoji || '📋',
        description: form.description.trim(),
      });
      setForm({ name: '', emoji: '📋', description: '' });
      setShowCreate(false);
      navigate(`/board/${board.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create board.');
      void boards;
    }
  }

  async function joinBoard(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const { boardId } = await api.joinBoard(joinCode.trim().toUpperCase());
      setJoinCode('');
      setMessage('Joined board successfully!');
      navigate(`/board/${boardId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join board.');
    }
  }

  function logout() {
    setToken(null);
    navigate('/');
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading your boards…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-xl font-extrabold text-brand-600">
            TaskFlow
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <div className={`avatar-${user?.avatarColor} flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold`}>
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <span className="font-medium text-gray-700">{user?.name}</span>
            </div>
            <button
              onClick={logout}
              className="rounded-xl px-3 py-2 font-medium text-gray-500 hover:text-red-600"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}
        {message && (
          <div className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-gray-900">
              Your boards
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {boards.length} board{boards.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="self-start rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            {showCreate ? 'Cancel' : '+ New board'}
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={createBoard}
            className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
          >
            <h3 className="font-display text-lg font-bold text-gray-900">
              Create a new board
            </h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-[64px_1fr]">
              <input
                value={form.emoji}
                onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                maxLength={2}
                aria-label="Emoji"
                className="rounded-xl border border-gray-200 px-2 py-2.5 text-center text-xl outline-none focus:border-brand-400"
              />
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Board name (e.g. Product Launch)"
                className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
              />
            </div>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Description (optional)"
              className="mt-3 w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              className="mt-4 rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
            >
              Create board
            </button>
          </form>
        )}

        <form
          onSubmit={joinBoard}
          className="mt-6 flex flex-col gap-3 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm sm:flex-row sm:items-center"
        >
          <div className="flex-1">
            <h3 className="font-display text-lg font-bold text-gray-900">
              Join a board
            </h3>
            <p className="text-sm text-gray-600">
              Have an invite code? Enter it below.
            </p>
          </div>
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="INVITE CODE"
            className="rounded-xl border border-gray-200 px-4 py-2.5 font-mono text-sm uppercase outline-none focus:border-brand-400 sm:w-48"
          />
          <button
            type="submit"
            className="rounded-xl border border-brand-500 px-5 py-2.5 text-sm font-semibold text-brand-600 hover:bg-brand-50"
          >
            Join
          </button>
        </form>

        {boards.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-gray-200 bg-white p-12 text-center">
            <div className="text-4xl">📋</div>
            <h3 className="font-display mt-3 text-lg font-bold text-gray-900">
              No boards yet
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Create your first board or join one with an invite code.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {boards.map((b) => {
              const pct =
                b.totalTasks > 0
                  ? Math.round((b.doneTasks / b.totalTasks) * 100)
                  : 0;
              return (
                <Link
                  key={b.id}
                  to={`/board/${b.id}`}
                  className="group rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition hover:border-brand-300 hover:shadow-md"
                >
                  <div className="text-3xl">{b.emoji}</div>
                  <h3 className="font-display mt-3 text-lg font-bold text-gray-900 group-hover:text-brand-600">
                    {b.name}
                  </h3>
                  {b.description && (
                    <p className="mt-1 truncate text-sm text-gray-500">
                      {b.description}
                    </p>
                  )}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">
                        {b.doneTasks}/{b.totalTasks} done
                      </span>
                      <span className="font-medium text-gray-700">{pct}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-gray-100">
                      <div
                        className="h-2 rounded-full bg-brand-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
