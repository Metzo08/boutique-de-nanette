import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SESSION_COOKIE, verifySession } from '@/lib/auth';

const MAX_BYTES = 5 * 1024 * 1024; // 5 Mo max
const DANGEROUS_PATTERNS = [
  /<\?php/i,
  /<script\b/i,
  /<svg\b/i,
  /<!doctype\s+html/i,
  /<html\b/i,
  /onerror\s*=/i,
  /onload\s*=/i,
  /javascript:/i,
];

function detectImageMagic(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return { mime: 'image/png', ext: 'png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  const gif = buf.toString('ascii', 0, 6);
  if (gif === 'GIF87a' || gif === 'GIF89a') return { mime: 'image/gif', ext: 'gif' };
  return null;
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  const session = verifySession(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ error: 'Authentification requise.' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Aucun fichier image fourni.' }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length > MAX_BYTES) {
      return NextResponse.json({ error: 'Image trop volumineuse (maximum 5 Mo).' }, { status: 413 });
    }

    // 1. Vérification binaire stricte (Magic Bytes)
    const detected = detectImageMagic(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: 'Fichier rejeté : signature binaire non conforme (seuls JPEG, PNG, WebP et GIF sont autorisés).' },
        { status: 400 }
      );
    }

    // 2. Protection anti-polyglot (scan intégral)
    const latin1 = buffer.toString('latin1');
    for (const pat of DANGEROUS_PATTERNS) {
      if (pat.test(latin1)) {
        return NextResponse.json(
          { error: 'Contenu actif suspect détecté dans l’image (bloqué par la sécurité).' },
          { status: 400 }
        );
      }
    }

    // 3. Nom de fichier aléatoire UUID (jamais le nom client)
    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

    if (isServerless) {
      const dataUrl = `data:${detected.mime};base64,${buffer.toString('base64')}`;
      return NextResponse.json({
        ok: true,
        url: dataUrl,
        mime: detected.mime,
        sizeBytes: buffer.length,
      });
    }

    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/${filename}`,
      mime: detected.mime,
      sizeBytes: buffer.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Échec du téléversement.' },
      { status: 500 }
    );
  }
}
