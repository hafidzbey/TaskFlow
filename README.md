<div align="center">

# TaskFlow

**Multi-user Kanban task board with drag & drop, assignees, analytics & activity feed**

[![React](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Recharts](https://img.shields.io/badge/Recharts-2-8884d8?style=for-the-badge&logo=recharts&logoColor=white)](https://recharts.org/)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-PostgreSQL-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![CI](https://github.com/hafidzbey/TaskFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/hafidzbey/TaskFlow/actions)

</div>

---

## Overview

**TaskFlow** is a free, multi-user Kanban task board for teams. Create boards, invite teammates, and manage work across **To Do / In Progress / Done** columns with native drag & drop, assignees, priorities, labels, a live activity feed, and progress analytics.

It's a real, production-ready SaaS starter: JWT authentication, multi-tenant boards with membership checks, position-ordered tasks, optimistic UI for column moves, and a full analytics endpoint feeding Recharts.

- **Multi-user & collaborative** — register/login, create or join boards via invite codes, invite members by email.
- **Kanban board** — 3 columns, native HTML5 drag & drop to move tasks, ordered by position.
- **Rich tasks** — title, description, priority (low/medium/high), label (bug/feature/design/...), assignee.
- **Activity feed** — every create / move / assign / complete / delete is recorded and shown per board.
- **Analytics** — status pie, priority bar, 14-day completion trend, and per-member assigned vs completed.

---

## Interface & Workflow Showcase

<p align="center">
  <img src="docs/screenshot-landing.png" alt="TaskFlow Landing" width="100%" />
</p>

| Dashboard | Board + Analytics |
| :---: | :---: |
| <img src="docs/screenshot-dashboard.png" alt="TaskFlow Dashboard" width="100%" /> | <img src="docs/screenshot-board.png" alt="TaskFlow Board" width="100%" /> |

---

## Features

| Area | Detail |
| :--- | :--- |
| **Authentication** | Email/password registration, `bcrypt` hashing (cost 12), JWT sessions (30d), `requireAuth` middleware |
| **Boards** | Create / delete (owner only); join via 8-char invite code; invite members by email; membership enforced on every read/write |
| **Tasks** | Create / update / delete; move between columns; reorder within a column; rich fields (priority, label, assignee, description) |
| **Drag & drop** | Native HTML5 DnD — drag a card to another column to change `status` (optimistic UI + server persist) |
| **Activity feed** | `activities` table records actor, action (`created`/`moved`/`assigned`/`completed`/`deleted`), target title, and detail |
| **Analytics** | Aggregates by status, priority, label, member (assigned vs completed), and a 14-day completion trend |
| **Validation** | All input validated with Zod on the server; enum-checked status/priority/label |
| **Security** | Passwords never returned; unique email index; cascade deletes; membership/ownership checks; parameterized queries via Drizzle |

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5, React Router 6 | SPA with protected routes & board views |
| **Charts** | Recharts 2 | Pie, bar, stacked horizontal bar, trend |
| **Styling** | Tailwind CSS 3, Plus Jakarta Sans + Inter | Utility-first UI |
| **Drag & drop** | Native HTML5 DnD events | Zero-dependency card moves |
| **Backend** | Express 4, Node 22 (`tsx` dev / bundled `esm` prod) | REST API, static serving, SPA fallback |
| **ORM & DB** | Drizzle ORM, Drizzle Kit, `pg`, PostgreSQL | Type-safe schema, migrations, pooling |
| **Auth** | `bcryptjs`, `jsonwebtoken`, Zod | Hashing, sessions, validation |
| **IDs** | `nanoid` | Invite codes |

---

## Project Structure

```text
taskflow/
├── client/
│   ├── index.html                      # HTML shell & fonts
│   └── src/
│       ├── lib/api.ts                  # Typed fetch client + types + constants
│       ├── pages/
│       │   ├── Landing.tsx             # Marketing hero + features
│       │   ├── Login.tsx               # Sign-in
│       │   ├── Register.tsx            # Sign-up
│       │   ├── Dashboard.tsx           # Board list, create, join by code
│       │   └── Board.tsx               # Kanban DnD, tasks, feed, Recharts
│       ├── App.tsx                     # Routes + PrivateRoute guard
│       ├── main.tsx                    # React entry
│       └── index.css                   # Tailwind + avatars/priority/drag styles
├── server/
│   ├── index.ts                        # Express app, routes, static, SPA fallback
│   ├── auth.ts                         # bcrypt + JWT + requireAuth + recordActivity
│   ├── seed.ts                         # demo user + "Product Launch" board
│   ├── routes/
│   │   ├── auth.ts                     # register / login / me
│   │   ├── boards.ts                   # CRUD + members + join + detail + feed
│   │   └── tasks.ts                    # CRUD + reorder + status move + analytics
│   └── db/
│       ├── schema.ts                   # users/boards/members/tasks/activities
│       └── index.ts                    # pg Pool + Drizzle client
├── drizzle/                            # Generated SQL migrations
├── .env.example                        # Environment template (no secrets)
├── drizzle.config.ts                   # Drizzle Kit config
├── package.json                        # Scripts & dependencies
├── tailwind.config.js                  # Tailwind theme + brand palette
├── tsconfig.json                       # Strict TypeScript config
└── vite.config.ts                      # Vite + React + API proxy
```

---

## Application Architecture

```text
┌────────────────────────────────────────────────────────────────┐
│               Browser Client (React 18 + Vite + Recharts)       │
│                                                                │
│   Landing / Login / Register    Dashboard    Board (Kanban)     │
│         │                          │             │             │
└─────────┼──────────────────────────┼─────────────┼─────────────┘
          │   fetch /api/* (Bearer JWT)             │
┌─────────▼──────────────────────────▼─────────────▼─────────────┐
│                    Express API Server (:3000)                    │
│                                                                │
│  /api/auth/*    /api/boards/*                                    │
│  • register     • CRUD + members + join                          │
│  • login        • /:id (members, tasks, activity feed)           │
│  • me           • /:id/tasks (CRUD, reorder, PATCH move)         │
│  • bcrypt+JWT   • /:id/tasks/reorder (persist column order)      │
│                 • /:id/analytics (status/priority/label/member)  │
└──────────────────────────────┬───────────────────────────────────┘
                               │ Drizzle ORM / parameterized SQL
┌──────────────────────────────▼───────────────────────────────────┐
│                           PostgreSQL                              │
│  users • boards (invite_code) • board_members                     │
│  tasks (status, priority, label, assignee, position, completed_at)│
│  activities (actor, action, target, detail, time)                 │
└──────────────────────────────────────────────────────────────────┘
```

### Drag & Drop Flow
1. **Drag start** — the card sets a `drag` payload (`taskId`, `fromStatus`) and gets a `dragging` style.
2. **Drag over a column** — the target column highlights (`drop-zone-active`).
3. **Drop** — an optimistic UI update moves the card instantly, then `PATCH /api/boards/:id/tasks/:taskId` persists the new `status`; the server assigns a position at the end of the target column and records a `moved`/`completed` activity.

---

## How to Build & Run

### 1. Prerequisites
- **Node.js** `>= 20`
- **PostgreSQL** — local, or free hosted (Neon / Supabase / Railway)

### 2. Install dependencies
```bash
npm install --legacy-peer-deps
```

### 3. Configure environment
Copy `.env.example` to `.env` and fill in your database connection:
```env
PORT=3000
DATABASE_URL="postgresql://user:password@host:5432/taskflow"
DB_SSL="true"
JWT_SECRET="a-long-random-secret"
CLIENT_URL="http://localhost:5173"
```

### 4. Apply the database schema
```bash
npm run db:push
```

### 5. (Optional) Seed a demo account + board
```bash
npm run db:seed
# demo@taskflow.app / demo12345  ·  board "Product Launch"
```

### 6. Development mode
Runs the API (port 3000) and Vite dev server (port 5173, proxying `/api`) together:
```bash
npm run dev
```

### 7. Type check & production build
```bash
npm run lint    # TypeScript type check
npm run build   # Builds client (Vite) + bundles server (esbuild)
npm start       # Serves API + built SPA on :3000
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health |
| `POST` | `/api/auth/register` | Public | Create account, return JWT + user |
| `POST` | `/api/auth/login` | Public | Sign in, return JWT + user |
| `GET` | `/api/auth/me` | Bearer | Current user profile |
| `GET` | `/api/boards` | Bearer | List own boards (with task counts) |
| `POST` | `/api/boards` | Bearer | Create a board |
| `GET` | `/api/boards/:id` | Bearer | Board detail: members, tasks, activity feed |
| `DELETE` | `/api/boards/:id` | Bearer | Delete board (owner only) |
| `POST` | `/api/boards/:id/members` | Bearer | Invite member by email |
| `POST` | `/api/boards/join` | Bearer | Join board via invite code |
| `POST` | `/api/boards/:id/tasks` | Bearer | Create a task |
| `PATCH` | `/api/boards/:id/tasks/:taskId` | Bearer | Update task / move status / assign |
| `POST` | `/api/boards/:id/tasks/reorder` | Bearer | Persist a column's drag order |
| `DELETE` | `/api/boards/:id/tasks/:taskId` | Bearer | Delete a task |
| `GET` | `/api/boards/:id/analytics` | Bearer | Status/priority/label/member/trend |

---

## Deploy

### Render (recommended — subdomain `.onrender.com`)
This repo ships `render.yaml`. The production server is a single Node process serving the API + built SPA:

1. Provision a free PostgreSQL database (**Neon** or Render Postgres).
2. On Render → New → Blueprint → point at this repo (`render.yaml` is auto-detected).
3. Set `DATABASE_URL` and `CLIENT_URL`; `JWT_SECRET` is auto-generated.
4. After first deploy, run `npm run db:push` (and optionally `npm run db:seed`) against the database.

Build command: `npm install --legacy-peer-deps && npm run build` · Start command: `npm start` · Health check: `/api/health`.

### Vercel / Railway
Any Node 22 host works — build with `npm run build`, start with `npm start`, and provide the same environment variables.

---

## License

Released under the [MIT License](LICENSE).
