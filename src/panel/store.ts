import fs from 'node:fs/promises';
import path from 'node:path';

import filenamify from 'filenamify';
import fsx from 'fs-extra/esm';
import json5 from 'json5';
import z from 'zod';

import { CONFIG_DIR } from '../common/config/zod.ts';
import { readPendingLogins, RUNS_FILE, setPendingLogin } from '../common/panel-state.ts';
import { PanelError } from './errors.ts';
import { readTail } from './system.ts';

import type { AuthTokenResponse } from '../common/device-auths.ts';
import type { PendingLogin, RunEntry } from '../common/panel-state.ts';

interface RawAccount {
  email: string;
  enabled?: boolean;
  [key: string]: unknown;
}

interface RawNotifier {
  type: string;
  token?: string;
  chatId?: string;
  apiUrl?: string;
}

interface RawConfig {
  accounts?: RawAccount[];
  notifiers?: RawNotifier[];
  cronSchedule?: string;
  usersDir?: string;
  countryCode?: string;
  skipClaimedElsewhere?: boolean;
  primaryAccount?: string;
  [key: string]: unknown;
}

export interface Account {
  email: string;
  enabled: boolean;
  auth: { deviceAuth: boolean; expiresAt?: string; refreshExpiresAt?: string };
  pendingLogin?: PendingLogin;
  lastRun?: RunEntry;
}

const CONFIG_NAME = process.env.CONFIG_FILE_NAME ?? 'config.json';
const configPath = path.resolve(CONFIG_DIR, CONFIG_NAME);
const deviceAuthsPath = path.join(CONFIG_DIR, 'device-auths.json');
const emailSchema = z.email();

export async function readConfig(): Promise<RawConfig> {
  return json5.parse<RawConfig>(await fs.readFile(configPath, 'utf8'));
}

export async function writeConfig(config: RawConfig): Promise<void> {
  const temporary = `${configPath}.tmp`;
  await fsx.outputJson(temporary, config, { spaces: 2 });
  await fsx.move(temporary, configPath, { overwrite: true });
}

export async function telegramNotifiers(): Promise<
  { token: string; chatId: string; apiUrl?: string }[]
> {
  const config = await readConfig();
  const all = [
    ...(config.notifiers ?? []),
    ...(config.accounts ?? []).flatMap((a) => (a.notifiers as RawNotifier[] | undefined) ?? []),
  ];
  return all.flatMap((n) =>
    n.type === 'telegram' && n.token && n.chatId
      ? [{ token: n.token, chatId: n.chatId, apiUrl: n.apiUrl }]
      : [],
  );
}

async function readDeviceAuths(): Promise<Record<string, AuthTokenResponse>> {
  try {
    return (await fsx.readJson(deviceAuthsPath)) as Record<string, AuthTokenResponse>;
  } catch {
    return {};
  }
}

export async function readRuns(limit: number): Promise<RunEntry[]> {
  const lines = await readTail(RUNS_FILE, Math.max(limit, 1) * 600);
  return lines
    .filter(Boolean)
    .slice(-limit)
    .toReversed()
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as RunEntry];
      } catch {
        return [];
      }
    });
}

export async function listAccounts(): Promise<Account[]> {
  const [config, auths, logins, runs] = await Promise.all([
    readConfig(),
    readDeviceAuths(),
    readPendingLogins(),
    readRuns(200),
  ]);
  return (config.accounts ?? []).map(({ email, enabled }) => {
    const auth = auths[email];
    return {
      email,
      enabled: enabled !== false,
      auth: {
        deviceAuth: Boolean(auth),
        expiresAt: auth?.expires_at,
        refreshExpiresAt: auth?.refresh_expires_at,
      },
      pendingLogin: logins[email],
      lastRun: runs.find((run) => run.email === email),
    };
  });
}

async function findAccount(email: string): Promise<Account> {
  const accounts = await listAccounts();
  const account = accounts.find((a) => a.email === email);
  if (!account) throw new PanelError(404, 'Аккаунт не найден');
  return account;
}

function cleanEmail(value: unknown): string {
  const result = emailSchema.safeParse(typeof value === 'string' ? value.trim() : value);
  if (!result.success) throw new PanelError(400, 'Некорректный email');
  return result.data;
}

async function forgetLogin(config: RawConfig, email: string): Promise<void> {
  const auths = await readDeviceAuths();
  if (email in auths) {
    const rest = Object.fromEntries(Object.entries(auths).filter(([key]) => key !== email));
    await fsx.outputJson(deviceAuthsPath, rest);
  }
  await setPendingLogin(email);
  const usersDir = config.usersDir ?? path.join(CONFIG_DIR, 'users');
  await fsx.remove(path.join(usersDir, filenamify(email)));
  await fsx.remove(path.join(CONFIG_DIR, `${email}-cookies.json`));
}

export async function addAccount(body: { email?: unknown }): Promise<Account> {
  const email = cleanEmail(body.email);
  const config = await readConfig();
  const accounts = config.accounts ?? [];
  if (accounts.some((a) => a.email === email)) throw new PanelError(409, 'Такой аккаунт уже есть');
  config.accounts = [...accounts, { email }];
  await writeConfig(config);
  return findAccount(email);
}

export async function updateAccount(
  email: string,
  body: { email?: unknown; enabled?: unknown },
): Promise<Account> {
  const config = await readConfig();
  const accounts = config.accounts ?? [];
  const account = accounts.find((a) => a.email === email);
  if (!account) throw new PanelError(404, 'Аккаунт не найден');
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean')
      throw new PanelError(400, 'Некорректное значение enabled');
    account.enabled = body.enabled;
  }
  const nextEmail = body.email === undefined ? email : cleanEmail(body.email);
  if (nextEmail !== email) {
    if (accounts.some((a) => a.email === nextEmail))
      throw new PanelError(409, 'Такой аккаунт уже есть');
    account.email = nextEmail;
    if (config.primaryAccount === email) config.primaryAccount = nextEmail;
    await forgetLogin(config, email);
  }
  await writeConfig(config);
  return findAccount(nextEmail);
}

export async function deleteAccount(email: string): Promise<void> {
  const config = await readConfig();
  const accounts = config.accounts ?? [];
  if (!accounts.some((a) => a.email === email)) throw new PanelError(404, 'Аккаунт не найден');
  config.accounts = accounts.filter((a) => a.email !== email);
  if (config.primaryAccount === email) delete config.primaryAccount;
  await writeConfig(config);
  await forgetLogin(config, email);
}

export interface Settings {
  skipClaimedElsewhere: boolean;
  primaryAccount?: string;
}

export function readSettings(config: RawConfig): Settings {
  return {
    skipClaimedElsewhere: config.skipClaimedElsewhere === true,
    primaryAccount: config.primaryAccount,
  };
}

export async function updateSettings(body: {
  skipClaimedElsewhere?: unknown;
  primaryAccount?: unknown;
}): Promise<Settings> {
  const config = await readConfig();
  if (body.skipClaimedElsewhere !== undefined) {
    if (typeof body.skipClaimedElsewhere !== 'boolean')
      throw new PanelError(400, 'Неверное значение');
    config.skipClaimedElsewhere = body.skipClaimedElsewhere;
  }
  if (body.primaryAccount !== undefined) {
    const { primaryAccount } = body;
    if (
      typeof primaryAccount !== 'string' ||
      !config.accounts?.some((a) => a.email === primaryAccount)
    )
      throw new PanelError(404, 'Аккаунт не найден');
    config.primaryAccount = primaryAccount;
  }
  await writeConfig(config);
  return readSettings(config);
}
