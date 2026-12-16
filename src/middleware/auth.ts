import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  role: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
}

function getConfiguredAdminEmails(): Set<string> {
  const raw = process.env['ADMIN_EMAILS'] ?? 'kumkumverma0106@gmail.com';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUser> {
  const email = (decoded.email ?? '').toLowerCase();
  const displayName = decoded.name || (email ? email.split('@')[0] : 'Whimsy Guest');
  const adminEmails = getConfiguredAdminEmails();

  try {
    const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    const shouldBeAdmin = adminEmails.has(email) || existing[0]?.role === 'ADMIN';
    const nextRole = shouldBeAdmin ? 'ADMIN' : 'CUSTOMER';

    const result = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email: decoded.email ?? 'guest@whimsynails.studio',
        displayName,
        role: nextRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: decoded.email ?? existing[0]?.email ?? 'guest@whimsynails.studio',
          displayName: existing[0]?.displayName || displayName,
          role: nextRole,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
  } catch (error) {
    console.warn('Optional auth token rejected:', error);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
    next();
  } catch (error) {
    console.error('Firebase ID token verification failed:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator privileges required for this action.' });
      return;
    }
    next();
  });
};
