import { Link } from 'react-router-dom';
import { getToken } from '../lib/api';

const features = [
  {
    icon: '🗂️',
    title: 'Kanban boards',
    body: 'Organize work into To Do, In Progress, and Done — see the whole project at a glance.',
  },
  {
    icon: '🤝',
    title: 'Team collaboration',
    body: 'Invite teammates by email or invite code, assign tasks, and work together in real time.',
  },
  {
    icon: '🎯',
    title: 'Priorities & labels',
    body: 'Mark tasks high/medium/low and tag them bug, feature, design and more to stay organized.',
  },
  {
    icon: '📊',
    title: 'Progress analytics',
    body: 'Charts for status, priority, labels, per-member progress, and a 14-day completion trend.',
  },
];

export default function Landing() {
  const authed = Boolean(getToken());

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link to="/" className="font-display text-xl font-extrabold text-brand-600">
          TaskFlow
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium">
          {authed ? (
            <Link
              to="/dashboard"
              className="rounded-xl bg-brand-500 px-4 py-2 text-white hover:bg-brand-600"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="text-gray-700 hover:text-brand-600">
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-brand-500 px-4 py-2 text-white hover:bg-brand-600"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-20 pt-12 text-center">
        <h1 className="font-display text-4xl font-extrabold leading-tight text-gray-900 sm:text-6xl">
          Kanban boards for{' '}
          <span className="text-brand-500">teams that ship</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600">
          Drag tasks across columns, assign teammates, track priorities and
          labels, and watch progress with live analytics. Free and simple.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            to={authed ? '/dashboard' : '/register'}
            className="w-full rounded-2xl bg-brand-500 px-8 py-3.5 text-center text-base font-semibold text-white shadow-lg shadow-brand-500/20 hover:bg-brand-600 sm:w-auto"
          >
            Start your board
          </Link>
          <Link
            to={authed ? '/dashboard' : '/login'}
            className="w-full rounded-2xl border border-gray-200 px-8 py-3.5 text-center text-base font-semibold text-gray-700 hover:border-brand-300 sm:w-auto"
          >
            Try the demo
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-gray-100 bg-gray-50/50 p-6 transition hover:border-brand-200"
            >
              <div className="text-3xl">{f.icon}</div>
              <h3 className="font-display mt-3 text-lg font-bold text-gray-900">
                {f.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-600">
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-gray-100 py-8 text-center text-sm text-gray-500">
        Built with ♥ by{' '}
        <a
          href="https://github.com/hafidzbey"
          className="font-medium text-brand-600 hover:underline"
        >
          hafidzbey
        </a>{' '}
        · TaskFlow
      </footer>
    </div>
  );
}
