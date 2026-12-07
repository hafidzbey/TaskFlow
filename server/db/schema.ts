import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    avatarColor: varchar('avatar_color', { length: 20 })
      .default('indigo')
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
);

export const boards = pgTable(
  'boards',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 200 }).default('').notNull(),
    emoji: varchar('emoji', { length: 8 }).default('📋').notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    inviteCode: varchar('invite_code', { length: 12 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    inviteIdx: uniqueIndex('boards_invite_idx').on(t.inviteCode),
    ownerIdx: index('boards_owner_idx').on(t.ownerId),
  })
);

export const boardMembers = pgTable(
  'board_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    boardUserIdx: uniqueIndex('board_members_board_user_idx').on(
      t.boardId,
      t.userId
    ),
  })
);

// status: 'todo' | 'doing' | 'done'
// priority: 'low' | 'medium' | 'high'
// label: a color category string
export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 140 }).notNull(),
    description: text('description').default('').notNull(),
    status: varchar('status', { length: 16 }).default('todo').notNull(),
    priority: varchar('priority', { length: 16 }).default('medium').notNull(),
    label: varchar('label', { length: 24 }).default('general').notNull(),
    assigneeId: uuid('assignee_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    position: integer('position').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => ({
    boardStatusPosIdx: index('tasks_board_status_pos_idx').on(
      t.boardId,
      t.status,
      t.position
    ),
    assigneeIdx: index('tasks_assignee_idx').on(t.assigneeId),
  })
);

// Activity feed: record of actions on a board
export const activities = pgTable(
  'activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    action: varchar('action', { length: 32 }).notNull(), // created / moved / assigned / completed / deleted
    target: varchar('target', { length: 140 }).notNull(), // task title snapshot
    detail: varchar('detail', { length: 200 }).default('').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    boardTimeIdx: index('activities_board_time_idx').on(
      t.boardId,
      t.createdAt
    ),
  })
);

export type User = typeof users.$inferSelect;
export type Board = typeof boards.$inferSelect;
export type BoardMember = typeof boardMembers.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Activity = typeof activities.$inferSelect;
