import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import type { User } from './db/schema';

const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim()) return secret;
  // Production must never sign tokens with a predictable fallback secret —
  // an attacker who knows the pattern could forge tokens for any account.
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET is required in production. Set a strong random value before starting the server.'
    );
  }
  return 'taskflow-dev-secret-change-in-production';
})();
const TOKEN_TTL = '30d';

export interface SessionPayload {
  userId: string;
  email: string;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signSession(user: User): string {
  const payload: SessionPayload = { userId: user.id, email: user.email };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function verifySession(token: string): SessionPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as SessionPayload;
  } catch {
    return null;
  }
}

export function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return null;
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = verifySession(token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  (req as Request & { session: SessionPayload }).session = session;
  next();
}

export function getSession(req: Request): SessionPayload | null {
  const token = extractToken(req);
  if (!token) return null;
  return verifySession(token);
}

const AVATAR_COLORS = [
  'indigo',
  'emerald',
  'rose',
  'amber',
  'sky',
  'violet',
  'teal',
  'orange',
];

export function randomAvatarColor(): string {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}

export async function recordActivity(
  boardId: string,
  actorId: string,
  action: string,
  target: string,
  detail = ''
): Promise<void> {
  const { db } = await import('./db');
  const { activities } = await import('./db/schema');
  await db.insert(activities).values({ boardId, actorId, action, target, detail });
}
