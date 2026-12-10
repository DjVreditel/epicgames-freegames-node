import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

const INIT_DATA_MAX_AGE_S = 24 * 60 * 60;
const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
const LINK_MAX_AGE_MS = 5 * 60 * 1000;
export const SESSION_COOKIE = 'epic_panel';

export interface PanelUser {
  id: number;
  name?: string;
}

export interface AuthOptions {
  botToken: string;
  allowedIds: number[];
}

const sign = (secret: Buffer, payload: string): string =>
  createHmac('sha256', secret).update(payload).digest('hex');

const sameHex = (a: string, b: string): boolean =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function verifyInitData(
  initData: string,
  botToken: string,
  nowS = Date.now() / 1000,
): PanelUser | undefined {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return undefined;
  params.delete('hash');
  const check = [...params.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .toSorted()
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  if (!sameHex(sign(secret, check), hash)) return undefined;
  if (nowS - Number(params.get('auth_date')) > INIT_DATA_MAX_AGE_S) return undefined;
  const user = JSON.parse(params.get('user') ?? '{}') as { id?: number; first_name?: string };
  return user.id ? { id: user.id, name: user.first_name } : undefined;
}

const sessionSecret = (botToken: string): Buffer =>
  createHmac('sha256', 'epic-panel-session').update(botToken).digest();

export function createSession(userId: number, botToken: string, nowS = Date.now() / 1000): string {
  const payload = `${userId.toFixed(0)}.${Math.floor(nowS + SESSION_MAX_AGE_S).toFixed(0)}`;
  return `${payload}.${sign(sessionSecret(botToken), payload)}`;
}

export function verifySession(
  value: string,
  botToken: string,
  nowS = Date.now() / 1000,
): PanelUser | undefined {
  const [id, exp, sig] = value.split('.');
  if (!id || !exp || !sig) return undefined;
  if (!sameHex(sign(sessionSecret(botToken), `${id}.${exp}`), sig)) return undefined;
  if (Number(exp) < nowS) return undefined;
  return { id: Number(id) };
}

const readCookie = (header: string | undefined, name: string): string | undefined =>
  header
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([key]) => key === name)?.[1];

const browserLinks = new Map<string, { userId: number; expiresAt: number }>();

export function createBrowserLink(userId: number): string {
  const token = randomBytes(24).toString('base64url');
  browserLinks.set(token, { userId, expiresAt: Date.now() + LINK_MAX_AGE_MS });
  return token;
}

export function consumeBrowserLink(token: string): number | undefined {
  const link = browserLinks.get(token);
  browserLinks.delete(token);
  return link && link.expiresAt > Date.now() ? link.userId : undefined;
}

export function setSessionCookie(res: Response, userId: number, botToken: string): void {
  res.cookie(SESSION_COOKIE, createSession(userId, botToken), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_S * 1000,
  });
}

export const requireUser =
  (getOptions: () => Promise<AuthOptions>) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const { botToken, allowedIds } = await getOptions();
    const header = req.get('authorization');
    const cookie = readCookie(req.get('cookie'), SESSION_COOKIE);
    let user: PanelUser | undefined;
    if (header?.startsWith('tma ')) user = verifyInitData(header.slice(4), botToken);
    else if (cookie) user = verifySession(cookie, botToken);
    if (!user || !allowedIds.includes(user.id)) {
      res.status(401).json({ error: 'Нет доступа' });
      return;
    }
    res.locals.user = user;
    next();
  };
