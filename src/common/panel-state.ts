import fs from 'node:fs/promises';
import path from 'node:path';

import fsx from 'fs-extra/esm';

import { CONFIG_DIR } from './config/zod.ts';

export const PANEL_DIR = path.join(CONFIG_DIR, 'panel');
export const RUNS_FILE = path.join(PANEL_DIR, 'runs.jsonl');
const LOGINS_FILE = path.join(PANEL_DIR, 'logins.json');

export interface RunEntry {
  at: string;
  email: string;
  ok: boolean;
  claimable: string[];
  country?: string;
  error?: string;
  durationMs: number;
}

export interface PendingLogin {
  url: string;
  since: string;
}

export type PendingLogins = Record<string, PendingLogin>;

export async function recordRun(entry: RunEntry): Promise<void> {
  await fsx.ensureDir(PANEL_DIR);
  await fs.appendFile(RUNS_FILE, `${JSON.stringify(entry)}\n`);
}

export async function readPendingLogins(): Promise<PendingLogins> {
  try {
    return (await fsx.readJson(LOGINS_FILE)) as PendingLogins;
  } catch {
    return {};
  }
}

export async function setPendingLogin(email: string, login?: PendingLogin): Promise<void> {
  const logins = await readPendingLogins();
  const others = Object.fromEntries(Object.entries(logins).filter(([key]) => key !== email));
  await fsx.outputJson(LOGINS_FILE, login ? { ...others, [email]: login } : others);
}
