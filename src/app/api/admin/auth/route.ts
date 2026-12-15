import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { readDb, writeDb, addAudit } from '@/lib/storeEngine';
import {
  SESSION_COOKIE,
  verifyPassword,
  signSession,
  verifySession,
} from '@/lib/auth';

// Protection anti-brute-force (10 échecs max par IP sur 15 minutes)
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const loginFailures = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = loginFailures.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    loginFailures.delete(ip);
    return false;
  }
  return entry.count >= LOGIN_MAX_FAILURES;
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = verifySession(token);
  if (!session) return NextResponse.json({ authenticated: false, user: null });
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'Trop de tentatives de connexion. Veuillez patienter 15 minutes.' },
      { status: 429 }
    );
  }
  try {
    const body = await req.json();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    const db = readDb();
    const user = db.users.find((u) => u.isActive && u.username.toLowerCase() === username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordFailure(ip);
      return NextResponse.json({ error: 'Identifiant ou mot de passe incorrect.' }, { status: 401 });
    }
    loginFailures.delete(ip);

    addAudit(db, user.fullName, 'CONNEXION_ADMIN', `Connexion réussie (${user.role}).`);
    writeDb(db);

    const token = signSession({
      sub: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    });
    const res = NextResponse.json({
      ok: true,
      user: { sub: user.id, username: user.username, fullName: user.fullName, role: user.role },
    });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
