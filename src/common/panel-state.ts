import fs from 'node:fs/promises';
import path from 'node:path';

import fsx from 'fs-extra/esm';

import { CONFIG_DIR } from './config/zod.ts';

export const PANEL_DIR = path.join(CONFIG_DIR, 'panel');
export const RUNS_FILE = path.join(PANEL_DIR, 'runs.jsonl');
const LOGINS_FILE = path.join(PANEL_DIR, 'logins.json');
const CLAIMED_FILE = path.join(PANEL_DIR, 'claimed.json');
const CLAIMABLE_FILE = path.join(PANEL_DIR, 'claimable.json');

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

export const findPendingEmail = (logins: PendingLogins, token: string): string | undefined =>
  Object.keys(logins).find((email) => logins[email]?.url.split('/').at(-1) === token);

export async function setPendingLogin(email: string, login?: PendingLogin): Promise<void> {
  const logins = await readPendingLogins();
  const others = Object.fromEntries(Object.entries(logins).filter(([key]) => key !== email));
  await fsx.outputJson(LOGINS_FILE, login ? { ...others, [email]: login } : others);
}

export async function readClaimed(): Promise<Record<string, string>> {
  try {
    return (await fsx.readJson(CLAIMED_FILE)) as Record<string, string>;
  } catch {
    return {};
  }
}

export async function markClaimed(email: string, offerIds: string[]): Promise<void> {
  if (offerIds.length === 0) return;
  const claimed = await readClaimed();
  const added = Object.fromEntries(offerIds.map((offerId) => [offerId, claimed[offerId] ?? email]));
  await fsx.outputJson(CLAIMED_FILE, { ...claimed, ...added });
}

export async function readClaimable(): Promise<Record<string, string[]>> {
  try {
    return (await fsx.readJson(CLAIMABLE_FILE)) as Record<string, string[]>;
  } catch {
    return {};
  }
}

export async function saveClaimable(byEmail: Record<string, string[]>): Promise<void> {
  const claimable = await readClaimable();
  await fsx.outputJson(CLAIMABLE_FILE, { ...claimable, ...byEmail });
}
