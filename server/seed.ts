import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';
import { db, pool } from './db';
import { users, boards, boardMembers, tasks } from './db/schema';
import { hashPassword } from './auth';

const nanoid = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

async function seed() {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'demo@taskflow.app'))
    .limit(1);

  if (existing.length > 0) {
    console.log('[seed] demo user already exists — skipping.');
    return;
  }

  const passwordHash = await hashPassword('demo12345');
  const [demo] = await db
    .insert(users)
    .values({ name: 'Demo User', email: 'demo@taskflow.app', passwordHash, avatarColor: 'indigo' })
    .returning();

  const [teammate] = await db
    .insert(users)
    .values({ name: 'Alice', email: 'alice@taskflow.app', passwordHash, avatarColor: 'emerald' })
    .returning();

  const [board] = await db
    .insert(boards)
    .values({
      name: 'Product Launch',
      description: 'Tasks for the v1.0 launch',
      emoji: '🚀',
      ownerId: demo.id,
      inviteCode: nanoid(),
    })
    .returning();

  await db.insert(boardMembers).values([
    { boardId: board.id, userId: demo.id },
    { boardId: board.id, userId: teammate.id },
  ]);

  const seedTasks = [
    { title: 'Design landing page', status: 'done', priority: 'high', label: 'design', assigneeId: teammate.id, position: 0 },
    { title: 'Set up CI pipeline', status: 'done', priority: 'medium', label: 'docs', assigneeId: demo.id, position: 1 },
    { title: 'Build auth flow', status: 'doing', priority: 'high', label: 'feature', assigneeId: demo.id, position: 0 },
    { title: 'Write API docs', status: 'doing', priority: 'low', label: 'docs', assigneeId: teammate.id, position: 1 },
    { title: 'Fix mobile nav bug', status: 'todo', priority: 'high', label: 'bug', assigneeId: null, position: 0 },
    { title: 'Plan launch event', status: 'todo', priority: 'medium', label: 'research', assigneeId: null, position: 1 },
  ];

  const now = new Date();
  await db.insert(tasks).values(
    seedTasks.map((t) => ({
      boardId: board.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      label: t.label,
      assigneeId: t.assigneeId,
      position: t.position,
      completedAt: t.status === 'done' ? now : null,
    }))
  );

  console.log('[seed] created demo user (demo@taskflow.app / demo12345) with "Product Launch" board.');
}

seed()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[seed] failed:', err.message);
    await pool.end();
    process.exit(1);
  });
