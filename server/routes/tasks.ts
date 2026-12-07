import { Router, type Request, type Response } from 'express';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { tasks, boardMembers, users } from '../db/schema';
import { requireAuth, getSession, recordActivity } from '../auth';

const router = Router();

const STATUSES = ['todo', 'doing', 'done'] as const;
const PRIORITIES = ['low', 'medium', 'high'] as const;
const LABELS = [
  'general',
  'bug',
  'feature',
  'design',
  'research',
  'docs',
  'urgent',
] as const;

const createTaskSchema = z.object({
  title: z.string().min(1).max(140),
  description: z.string().max(1000).optional(),
  priority: z.enum(PRIORITIES).optional(),
  label: z.enum(LABELS).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  status: z.enum(STATUSES).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(140).optional(),
  description: z.string().max(1000).optional(),
  priority: z.enum(PRIORITIES).optional(),
  label: z.enum(LABELS).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  status: z.enum(STATUSES).optional(),
  position: z.number().int().min(0).optional(),
});

const reorderSchema = z.object({
  status: z.enum(STATUSES),
  order: z.array(z.string().uuid()),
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

async function nextPosition(boardId: string, status: string) {
  const rows = await db
    .select({ position: tasks.position })
    .from(tasks)
    .where(and(eq(tasks.boardId, boardId), eq(tasks.status, status)));
  return rows.length;
}

// POST /api/boards/:boardId/tasks — create a task
router.post(
  '/:boardId/tasks',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const boardId = req.params.boardId;

    if (!(await assertMember(boardId, session.userId))) {
      res.status(403).json({ error: 'You are not a member of this board.' });
      return;
    }

    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    const status = parsed.data.status ?? 'todo';

    // Validate assignee is a member (if provided)
    if (parsed.data.assigneeId) {
      const members = await db
        .select({ userId: boardMembers.userId })
        .from(boardMembers)
        .where(eq(boardMembers.boardId, boardId));
      if (!members.some((m) => m.userId === parsed.data.assigneeId)) {
        res.status(400).json({ error: 'Assignee must be a board member.' });
        return;
      }
    }

    const position = await nextPosition(boardId, status);

    const [task] = await db
      .insert(tasks)
      .values({
        boardId,
        title: parsed.data.title,
        description: parsed.data.description ?? '',
        status,
        priority: parsed.data.priority ?? 'medium',
        label: parsed.data.label ?? 'general',
        assigneeId: parsed.data.assigneeId ?? null,
        position,
        completedAt: status === 'done' ? new Date() : null,
      })
      .returning();

    await recordActivity(
      boardId,
      session.userId,
      'created',
      task.title,
      `in ${status}`
    );

    res.status(201).json({ task });
  }
);

// PATCH /api/boards/:boardId/tasks/:taskId — update (incl. status move / drag)
router.patch(
  '/:boardId/tasks/:taskId',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const boardId = req.params.boardId;
    const taskId = req.params.taskId;

    if (!(await assertMember(boardId, session.userId))) {
      res.status(403).json({ error: 'You are not a member of this board.' });
      return;
    }

    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message });
      return;
    }

    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.boardId, boardId)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) updates[k] = v;
    }

    // Handle completion timestamp on status change
    const newStatus = parsed.data.status;
    if (newStatus && newStatus !== existing.status) {
      updates.completedAt = newStatus === 'done' ? new Date() : null;
      // If moving columns without explicit position, place at end of target column
      if (parsed.data.position === undefined) {
        updates.position = await nextPosition(boardId, newStatus);
      }
    }

    const [task] = await db
      .update(tasks)
      .set(updates)
      .where(eq(tasks.id, taskId))
      .returning();

    // Activity feed
    if (newStatus && newStatus !== existing.status) {
      await recordActivity(
        boardId,
        session.userId,
        newStatus === 'done' ? 'completed' : 'moved',
        task.title,
        `${existing.status} → ${newStatus}`
      );
    } else if (
      parsed.data.assigneeId !== undefined &&
      parsed.data.assigneeId !== existing.assigneeId
    ) {
      let name = 'Unassigned';
      if (parsed.data.assigneeId) {
        const [u] = await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, parsed.data.assigneeId))
          .limit(1);
        name = u?.name ?? 'Member';
      }
      await recordActivity(
        boardId,
        session.userId,
        'assigned',
        task.title,
        `→ ${name}`
      );
    }

    res.json({ task });
  }
);

// POST /api/boards/:boardId/tasks/reorder — persist a column's drag order
router.post(
  '/:boardId/tasks/reorder',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const boardId = req.params.boardId;

    if (!(await assertMember(boardId, session.userId))) {
      res.status(403).json({ error: 'You are not a member of this board.' });
      return;
    }

    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder payload.' });
      return;
    }

    const { status, order } = parsed.data;
    await Promise.all(
      order.map((taskId, idx) =>
        db
          .update(tasks)
          .set({ position: idx, status, updatedAt: new Date() })
          .where(and(eq(tasks.id, taskId), eq(tasks.boardId, boardId)))
      )
    );

    const rows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.boardId, boardId))
      .orderBy(tasks.position);

    res.json({ tasks: rows });
  }
);

// DELETE /api/boards/:boardId/tasks/:taskId — delete a task
router.delete(
  '/:boardId/tasks/:taskId',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const boardId = req.params.boardId;
    const taskId = req.params.taskId;

    if (!(await assertMember(boardId, session.userId))) {
      res.status(403).json({ error: 'You are not a member of this board.' });
      return;
    }

    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.boardId, boardId)))
      .returning({ title: tasks.title });

    if (!deleted) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    await recordActivity(boardId, session.userId, 'deleted', deleted.title);
    res.json({ deleted: taskId });
  }
);

// GET /api/boards/:boardId/analytics — board analytics aggregates
router.get(
  '/:boardId/analytics',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const boardId = req.params.boardId;

    if (!(await assertMember(boardId, session.userId))) {
      res.status(403).json({ error: 'You are not a member of this board.' });
      return;
    }

    const rows = await db
      .select({
        status: tasks.status,
        priority: tasks.priority,
        label: tasks.label,
        assigneeId: tasks.assigneeId,
        createdAt: tasks.createdAt,
        completedAt: tasks.completedAt,
      })
      .from(tasks)
      .where(eq(tasks.boardId, boardId));

    const byStatus = STATUSES.map((s) => ({
      status: s,
      count: rows.filter((r) => r.status === s).length,
    }));

    const byPriority = PRIORITIES.map((p) => ({
      priority: p,
      count: rows.filter((r) => r.priority === p).length,
    }));

    const byLabel = LABELS.map((l) => ({
      label: l,
      count: rows.filter((r) => r.label === l).length,
    })).filter((l) => l.count > 0);

    // Per-member: assigned + completed
    const members = await db
      .select({ userId: boardMembers.userId, name: users.name })
      .from(boardMembers)
      .innerJoin(users, eq(boardMembers.userId, users.id))
      .where(eq(boardMembers.boardId, boardId));

    const byMember = members.map((m) => {
      const assigned = rows.filter((r) => r.assigneeId === m.userId).length;
      const completed = rows.filter(
        (r) => r.assigneeId === m.userId && r.status === 'done'
      ).length;
      return { userId: m.userId, name: m.name, assigned, completed };
    });

    // Completion trend by day (last 14 days)
    const days: { day: string; completed: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const completed = rows.filter(
        (r) => r.completedAt && r.completedAt.toISOString().slice(0, 10) === key
      ).length;
      days.push({ day: key.slice(5), completed });
    }

    res.json({ byStatus, byPriority, byLabel, byMember, trend: days });
  }
);

// validate inArray import usage (kept for potential filtering)
void inArray;

export default router;
