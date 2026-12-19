import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../../db/index.ts';
import { users, wallets } from '../../db/schema.ts';
import { UserRole } from '../../shared/dto.ts';

export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUser;
}

async function syncAuthenticatedUser(decoded: DecodedIdToken): Promise<DbUser> {
  const email = decoded.email ?? `${decoded.uid}@isharahub.local`;
  const displayName = decoded.name ?? email.split('@')[0] ?? 'Learner';
  const avatarUrl = decoded.picture ?? null;

  const [existing] = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (existing) {
    return existing;
  }

  const [inserted] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      displayName,
      avatarUrl,
      role: UserRole.Learner,
      roleApprovalStatus: 'approved',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email },
    })
    .returning();

  // Ensure wallet exists for every user
  await db
    .insert(wallets)
    .values({
      userId: inserted.id,
      balance: 100,
      totalEarned: 100,
      currentStreak: 1,
      longestStreak: 1,
      lastActivityDate: new Date().toISOString().slice(0, 10),
    })
    .onConflictDoNothing();

  return inserted;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.appUser = await syncAuthenticatedUser(decoded);
    next();
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.appUser = await syncAuthenticatedUser(decoded);
  } catch {
    // Optional auth proceeds unauthenticated
  }
  next();
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.appUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.appUser.role as UserRole)) {
      res.status(403).json({ error: 'You do not have the required role to access this resource.' });
      return;
    }
    next();
  };
}
