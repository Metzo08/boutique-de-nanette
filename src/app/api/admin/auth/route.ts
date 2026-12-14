import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { readDb, writeDb, addAudit } from '@/lib/storeEngine';
import {
  SESSION_COOKIE,
  verifyPassword,
  signSession,
  verifySession,
} from '@/lib/auth';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = verifySession(token);
  if (!session) return NextResponse.json({ authenticated: false, user: null });
  return NextResponse.json({ authenticated: true, user: session });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    const db = readDb();
    const user = db.users.find((u) => u.isActive && u.username.toLowerCase() === username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: 'Identifiant ou mot de passe incorrect.' }, { status: 401 });
    }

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
