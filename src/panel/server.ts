import { once } from 'node:events';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import express from 'express';
import { pino } from 'pino';

import { findPendingEmail, readPendingLogins } from '../common/panel-state.ts';
import { consumeBrowserLink, createBrowserLink, requireUser, setSessionCookie } from './auth.ts';
import { PanelError } from './errors.ts';
import { freeGames } from './games.ts';
import {
  addAccount,
  deleteAccount,
  listAccounts,
  readConfig,
  readRuns,
  readSettings,
  telegramNotifiers,
  updateAccount,
  updateSettings,
  writeConfig,
} from './store.ts';
import {
  applySchedule,
  cleanSchedule,
  nextRun,
  parseSchedule,
  readLog,
  scanState,
  startScan,
  toCron,
} from './system.ts';

import type { NextFunction, Request, Response } from 'express';

import type { DeviceAuthorizationCodeResponse, DeviceLogin } from '../device-login.ts';
import type { AuthOptions, PanelUser } from './auth.ts';

const logger = pino({ base: undefined });
const PORT = Number(process.env.PANEL_PORT ?? 8083);
const HOST = process.env.PANEL_HOST ?? '127.0.0.1';
const { PANEL_URL } = process.env;
const WEB_DIR = path.resolve('panel/web/dist');

async function authOptions(): Promise<AuthOptions> {
  const notifiers = await telegramNotifiers();
  const botToken = notifiers[0]?.token;
  if (!botToken) throw new PanelError(500, 'В конфиге нет Telegram-нотификатора');
  return {
    botToken,
    allowedIds: notifiers.map((n) => Number(n.chatId)).filter((id) => Number.isSafeInteger(id)),
  };
}

const currentUser = (res: Response): PanelUser => res.locals.user as PanelUser;

const clamp = (value: unknown, fallback: number, max: number): number => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? Math.min(number, max) : fallback;
};

async function ensureIdle(): Promise<void> {
  const scan = await scanState();
  if (scan.running) {
    throw new PanelError(409, 'Дождитесь окончания проверки');
  }
}

const api = express.Router();
api.use(requireUser(authOptions));

api.get('/me', (_req, res) => {
  res.json(currentUser(res));
});

api.post('/browser-link', (req, res) => {
  const base = PANEL_URL ?? `${req.protocol}://${req.get('host') ?? 'localhost'}/`;
  res.json({ url: new URL(`auth/${createBrowserLink(currentUser(res).id)}`, base).href });
});

api.get('/overview', async (_req, res) => {
  const [config, scan, next, runs, accounts] = await Promise.all([
    readConfig(),
    scanState(),
    nextRun(),
    readRuns(1),
    listAccounts(),
  ]);
  res.json({
    scan,
    nextRun: next,
    lastRun: runs[0]?.at,
    schedule: parseSchedule(config.cronSchedule),
    accounts: accounts.length,
    ...readSettings(config),
  });
});

api.put(
  '/settings',
  async (
    req: Request<unknown, unknown, { skipClaimedElsewhere?: unknown; primaryAccount?: unknown }>,
    res,
  ) => {
    res.json(await updateSettings(req.body));
  },
);

api.get('/games', async (_req, res) => {
  const config = await readConfig();
  res.json(await freeGames(config.countryCode ?? 'US'));
});

api.get('/accounts', async (_req, res) => {
  res.json(await listAccounts());
});

api.post('/accounts', async (req: Request<unknown, unknown, { email?: unknown }>, res) => {
  res.status(201).json(await addAccount(req.body));
});

api.put(
  '/accounts/:email',
  async (req: Request<{ email: string }, unknown, { email?: unknown; enabled?: unknown }>, res) => {
    if (req.body.email !== undefined && req.body.email !== req.params.email) await ensureIdle();
    res.json(await updateAccount(req.params.email, req.body));
  },
);

api.delete('/accounts/:email', async (req: Request<{ email: string }>, res) => {
  await ensureIdle();
  await deleteAccount(req.params.email);
  res.status(204).end();
});

api.post('/scan', async (req: Request<unknown, unknown, { email?: unknown } | undefined>, res) => {
  const email = req.body?.email;
  if (email !== undefined) {
    const accounts = await listAccounts();
    if (!accounts.some((account) => account.email === email)) {
      throw new PanelError(404, 'Аккаунт не найден');
    }
  }
  await startScan(typeof email === 'string' ? email : undefined);
  res.status(202).json({ started: true });
});

api.get('/runs', async (req, res) => {
  res.json(await readRuns(clamp(req.query.limit, 50, 500)));
});

api.get('/logs', async (req, res) => {
  res.json({ lines: await readLog(clamp(req.query.lines, 300, 2000)) });
});

api.put(
  '/schedule',
  async (req: Request<unknown, unknown, { hours?: unknown; minute?: unknown }>, res) => {
    const schedule = cleanSchedule(req.body);
    await applySchedule(schedule);
    const config = await readConfig();
    config.cronSchedule = toCron(schedule);
    await writeConfig(config);
    res.json(schedule);
  },
);

const app = express();
app.disable('x-powered-by');
app.use(express.json());

app.get('/auth/:token', async (req: Request<{ token: string }>, res) => {
  const userId = consumeBrowserLink(req.params.token);
  if (!userId) {
    res.status(410).send('Ссылка устарела. Откройте панель из бота ещё раз.');
    return;
  }
  const { botToken } = await authOptions();
  setSessionCookie(res, userId, botToken);
  res.redirect('/');
});

async function waitForIdle(): Promise<void> {
  const scan = await scanState();
  if (!scan.running) return;
  await sleep(5000);
  await waitForIdle();
}

async function finishLogin(
  email: string,
  login: DeviceLogin,
  deviceCode: DeviceAuthorizationCodeResponse,
): Promise<void> {
  try {
    await login.completeLogin(deviceCode);
    await waitForIdle();
    await startScan(email);
  } catch (error) {
    logger.error({ err: error, email }, 'Epic login failed');
  }
}

app.get('/epic-login/:token', async (req: Request<{ token: string }>, res) => {
  const email = findPendingEmail(await readPendingLogins(), req.params.token);
  if (!email) {
    res.status(410).send('Ссылка устарела. Если вход понадобится, бот пришлёт новую.');
    return;
  }
  const { DeviceLogin: Login } = await import('../device-login.ts');
  const login = new Login({ user: email });
  const deviceCode = await login.startDeviceAuthorization();
  res.redirect(deviceCode.verification_uri_complete);
  await finishLogin(email, login, deviceCode);
});

app.use('/api', api);
app.use(express.static(WEB_DIR));

app.use((failure: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (failure instanceof PanelError && failure.status < 500) {
    res.status(failure.status).json({ error: failure.message });
    return;
  }
  logger.error(failure);
  res
    .status(500)
    .json({ error: failure instanceof PanelError ? failure.message : 'Внутренняя ошибка' });
});

async function setMenuButtons(): Promise<void> {
  if (!PANEL_URL) return;
  const notifiers = await telegramNotifiers();
  await Promise.all(
    notifiers.map(async ({ token, chatId, apiUrl }) => {
      const response = await fetch(
        `${apiUrl ?? 'https://api.telegram.org'}/bot${token}/setChatMenuButton`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            menu_button: { type: 'web_app', text: 'Панель', web_app: { url: PANEL_URL } },
          }),
        },
      );
      if (!response.ok) logger.warn({ chatId, status: response.status }, 'Menu button not set');
    }),
  );
}

const server = app.listen(PORT, HOST);
await once(server, 'listening');
logger.info({ host: HOST, port: PORT }, 'Epic panel listening');

try {
  await setMenuButtons();
} catch (error) {
  logger.warn({ err: error }, 'Menu button setup failed');
}
