import { Router, type Request, type Response } from 'express';
import { and, eq, inArray, desc } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';
import { z } from 'zod';
import { db } from '../db';
import { boards, boardMembers, users, tasks, activities } from '../db/schema';
import { requireAuth, getSession, recordActivity } from '../auth';

const PRIORITIES = ['low', 'medium', 'high'] as const;

const router = Router();
const nanoid = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

const createBoardSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(200).optional(),
  emoji: z.string().max(8).optional(),
});

async function assertMember(boardId: string, userId: string) {
  const rows = await db
    .select({ userId: boardMembers.userId })
    .from(boardMembers)
    .where(
      and(eq(boardMembers.boardId, boardId), eq(boardMembers.userId, userId))
    )
    .limit(1);
  return rows.length > 0;
}

// POST /api/boards — create board (creator becomes owner + first member)
router.post('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = createBoardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const [board] = await db
    .insert(boards)
    .values({
      name: parsed.data.name,
      description: parsed.data.description ?? '',
      emoji: parsed.data.emoji ?? '📋',
      ownerId: session.userId,
      inviteCode: nanoid(),
    })
    .returning();

  await db
    .insert(boardMembers)
    .values({ boardId: board.id, userId: session.userId });

  res.status(201).json({ board });
});

// GET /api/boards — list boards the user belongs to
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;

  const memberships = await db
    .select({ boardId: boardMembers.boardId })
    .from(boardMembers)
    .where(eq(boardMembers.userId, session.userId));

  const boardIds = memberships.map((m) => m.boardId);
  if (boardIds.length === 0) {
    res.json({ boards: [] });
    return;
  }

  const rows = await db
    .select()
    .from(boards)
    .where(inArray(boards.id, boardIds));

  const taskRows = await db
    .select({ boardId: tasks.boardId, status: tasks.status })
    .from(tasks)
    .where(inArray(tasks.boardId, boardIds));

  const stats = new Map<string, { total: number; done: number }>();
  for (const t of taskRows) {
    const s = stats.get(t.boardId) ?? { total: 0, done: 0 };
    s.total++;
    if (t.status === 'done') s.done++;
    stats.set(t.boardId, s);
  }

  const result = rows.map((b) => {
    const s = stats.get(b.id) ?? { total: 0, done: 0 };
    return { ...b, totalTasks: s.total, doneTasks: s.done };
  });

  res.json({ boards: result });
});

// GET /api/boards/overview — cross-board analytics (define before :id)
router.get('/overview', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;

  const memberships = await db
    .select({ boardId: boardMembers.boardId })
    .from(boardMembers)
    .where(eq(boardMembers.userId, session.userId));
  const boardIds = memberships.map((m) => m.boardId);

  if (boardIds.length === 0) {
    res.json({
      totals: { boards: 0, tasks: 0, done: 0, doing: 0, todo: 0, overdue: 0 },
      byPriority: [],
      completionTrend: [],
      perBoard: [],
    });
    return;
  }

  const rows = await db
    .select({
      boardId: tasks.boardId,
      status: tasks.status,
      priority: tasks.priority,
      completedAt: tasks.completedAt,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .where(inArray(tasks.boardId, boardIds));

  const boardRows = await db
    .select({ id: boards.id, name: boards.name, emoji: boards.emoji })
    .from(boards)
    .where(inArray(boards.id, boardIds));

  const now = new Date();
  const done = rows.filter((r) => r.status === 'done').length;
  const doing = rows.filter((r) => r.status === 'doing').length;
  const todo = rows.filter((r) => r.status === 'todo').length;
  // Overdue: not done and created > 14 days ago (no due date field tracked)
  const overdue = rows.filter(
    (r) => r.status !== 'done' &&
      (now.getTime() - r.createdAt.getTime()) / 86400000 > 14
  ).length;

  const totals = {
    boards: boardIds.length,
    tasks: rows.length,
    done,
    doing,
    todo,
    overdue,
  };

  const byPriority = PRIORITIES.map((p) => ({
    priority: p,
    count: rows.filter((r) => r.priority === p).length,
  }));

  // Completion trend last 14 days
  const completionTrend: { day: string; completed: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const completed = rows.filter(
      (r) => r.completedAt && r.completedAt.toISOString().slice(0, 10) === key
    ).length;
    completionTrend.push({ day: key.slice(5), completed });
  }

  const perBoard = boardRows.map((b) => {
    const bRows = rows.filter((r) => r.boardId === b.id);
    const bDone = bRows.filter((r) => r.status === 'done').length;
    return {
      name: `${b.emoji} ${b.name}`,
      total: bRows.length,
      done: bDone,
      completionRate: bRows.length > 0 ? Math.round((bDone / bRows.length) * 100) : 0,
    };
  });

  res.json({ totals, byPriority, completionTrend, perBoard });
});

// GET /api/boards/:id — board detail: members, tasks, activity feed
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const boardId = req.params.id;

  if (!(await assertMember(boardId, session.userId))) {
    res.status(403).json({ error: 'You are not a member of this board.' });
    return;
  }

  const [board] = await db
    .select()
    .from(boards)
    .where(eq(boards.id, boardId))
    .limit(1);
  if (!board) {
    res.status(404).json({ error: 'Board not found.' });
    return;
  }

  const members = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarColor: users.avatarColor,
    })
    .from(boardMembers)
    .innerJoin(users, eq(boardMembers.userId, users.id))
    .where(eq(boardMembers.boardId, boardId));

  const boardTasks = await db
    .select()
    .from(tasks)
    .where(eq(tasks.boardId, boardId))
    .orderBy(tasks.position);

  const feed = await db
    .select({
      id: activities.id,
      actorId: activities.actorId,
      actorName: users.name,
      actorColor: users.avatarColor,
      action: activities.action,
      target: activities.target,
      detail: activities.detail,
      createdAt: activities.createdAt,
    })
    .from(activities)
    .innerJoin(users, eq(activities.actorId, users.id))
    .where(eq(activities.boardId, boardId))
    .orderBy(desc(activities.createdAt))
    .limit(30);

  res.json({ board, members, tasks: boardTasks, activities: feed });
});

// POST /api/boards/:id/members — add member by email
router.post('/:id/members', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const boardId = req.params.id;
  const email = String(req.body?.email ?? '').toLowerCase().trim();

  if (!(await assertMember(boardId, session.userId))) {
    res.status(403).json({ error: 'You are not a member of this board.' });
    return;
  }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (!user) {
    res.status(404).json({ error: 'No TaskFlow account with that email.' });
    return;
  }

  const existing = await db
    .select({ id: boardMembers.id })
    .from(boardMembers)
    .where(
      and(eq(boardMembers.boardId, boardId), eq(boardMembers.userId, user.id))
    )
    .limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: 'User is already a member.' });
    return;
  }

  await db.insert(boardMembers).values({ boardId, userId: user.id });
  res.status(201).json({ added: user.id });
});

// POST /api/boards/join — join a board via invite code
router.post('/join', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const code = String(req.body?.inviteCode ?? '').toUpperCase().trim();

  const [board] = await db
    .select({ id: boards.id })
    .from(boards)
    .where(eq(boards.inviteCode, code))
    .limit(1);
  if (!board) {
    res.status(404).json({ error: 'Invalid invite code.' });
    return;
  }

  const existing = await db
    .select({ id: boardMembers.id })
    .from(boardMembers)
    .where(
      and(eq(boardMembers.boardId, board.id), eq(boardMembers.userId, session.userId))
    )
    .limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: 'You are already a member.' });
    return;
  }

  await db.insert(boardMembers).values({ boardId: board.id, userId: session.userId });
  res.json({ boardId: board.id });
});

// DELETE /api/boards/:id — delete board (owner only)
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const [board] = await db
    .select({ ownerId: boards.ownerId })
    .from(boards)
    .where(eq(boards.id, req.params.id))
    .limit(1);
  if (!board) {
    res.status(404).json({ error: 'Board not found.' });
    return;
  }
  if (board.ownerId !== session.userId) {
    res.status(403).json({ error: 'Only the owner can delete this board.' });
    return;
  }
  await db.delete(boards).where(eq(boards.id, req.params.id));
  res.json({ deleted: req.params.id });
});

// recordActivity is used by task routes
void recordActivity;

export default router;
