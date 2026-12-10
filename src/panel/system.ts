import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify, stripVTControlCharacters } from 'node:util';

import fsx from 'fs-extra/esm';

import { PanelError } from './errors.ts';

const run = promisify(execFile);
const CLAIM_UNIT = 'epic-claimer.service';
const MANUAL_UNIT = 'epic-claimer-manual.service';
const TIMER_UNIT = 'epic-claimer.timer';
const TIMER_DROPIN =
  process.env.PANEL_TIMER_DROPIN ?? '/etc/systemd/system/epic-claimer.timer.d/schedule.conf';
const DEFAULT_CRON = '0 0,6,12,18 * * *';
const LOG_FILE = path.resolve(process.env.PANEL_LOG_FILE ?? 'epic-games.log');

export interface Schedule {
  hours: number[];
  minute: number;
}

export interface ScanState {
  running: boolean;
  email?: string;
  startedAt?: string;
}

export async function readTail(file: string, bytes: number): Promise<string[]> {
  let handle: fs.FileHandle;
  try {
    handle = await fs.open(file);
  } catch {
    return [];
  }
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, bytes);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, size - length);
    const lines = buffer.toString('utf8').split('\n');
    if (length < size) lines.shift();
    return lines;
  } finally {
    await handle.close();
  }
}

export async function readLog(lines: number): Promise<string[]> {
  const tail = await readTail(LOG_FILE, lines * 400);
  return tail
    .map((line) => stripVTControlCharacters(line).trimEnd())
    .filter(Boolean)
    .slice(-lines);
}

async function systemctl(...args: string[]): Promise<string> {
  const { stdout } = await run('systemctl', args);
  return stdout.trim();
}

async function isActive(unit: string): Promise<boolean> {
  try {
    await run('systemctl', ['is-active', '--quiet', unit]);
    return true;
  } catch {
    return false;
  }
}

async function unitTime(unit: string, property: string): Promise<string | undefined> {
  try {
    const value = await systemctl('show', unit, '-p', property, '--value');
    const match = /(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) (?:([+-]\d{2})(\d{2})?|UTC)$/.exec(
      value,
    );
    if (!match) return undefined;
    const [, date = '', time = '', hours, minutes = '00'] = match;
    const offset = hours ? `${hours}:${minutes}` : 'Z';
    return new Date(`${date}T${time}${offset}`).toISOString();
  } catch {
    return undefined;
  }
}

let manualEmail: string | undefined;

export async function scanState(): Promise<ScanState> {
  if (await isActive(MANUAL_UNIT)) {
    return {
      running: true,
      email: manualEmail,
      startedAt: await unitTime(MANUAL_UNIT, 'ActiveEnterTimestamp'),
    };
  }
  if (await isActive(CLAIM_UNIT)) {
    return { running: true, startedAt: await unitTime(CLAIM_UNIT, 'ActiveEnterTimestamp') };
  }
  return { running: false };
}

export async function nextRun(): Promise<string | undefined> {
  return unitTime(TIMER_UNIT, 'NextElapseUSecRealtime');
}

export async function startScan(email?: string): Promise<void> {
  const scan = await scanState();
  if (scan.running) throw new PanelError(409, 'Проверка уже идёт');
  if (!email) {
    await systemctl('start', '--no-block', CLAIM_UNIT);
    return;
  }
  manualEmail = email;
  const env = ['PATH', 'PLAYWRIGHT_BROWSERS_PATH', 'NODE_ENV'].flatMap((key) =>
    process.env[key] ? [`--setenv=${key}=${process.env[key]}`] : [],
  );
  await run('systemd-run', [
    `--unit=${MANUAL_UNIT}`,
    '--collect',
    '--no-block',
    `--working-directory=${process.cwd()}`,
    '-p',
    'RuntimeMaxSec=30min',
    '-p',
    `StandardOutput=append:${LOG_FILE}`,
    '-p',
    `StandardError=append:${LOG_FILE}`,
    ...env,
    `--setenv=ONLY_ACCOUNT=${email}`,
    '/usr/bin/xvfb-run',
    '-a',
    process.execPath,
    'src/index.ts',
  ]);
}

export function parseSchedule(cron = DEFAULT_CRON): Schedule {
  const match = /^(\d{1,2}) ([\d,]+) \* \* \*$/.exec(cron.trim());
  if (!match?.[1] || !match[2]) return parseSchedule(DEFAULT_CRON);
  return { minute: Number(match[1]), hours: match[2].split(',').map(Number) };
}

export function cleanSchedule(body: { hours?: unknown; minute?: unknown }): Schedule {
  const { hours, minute } = body;
  const isHour = (h: unknown): h is number =>
    Number.isInteger(h) && Number(h) >= 0 && Number(h) <= 23;
  if (!Array.isArray(hours) || hours.length === 0 || !hours.every(isHour)) {
    throw new PanelError(400, 'Нужен хотя бы один час от 0 до 23');
  }
  if (!Number.isInteger(minute) || Number(minute) < 0 || Number(minute) > 59) {
    throw new PanelError(400, 'Минута должна быть от 0 до 59');
  }
  return { hours: [...new Set(hours)].toSorted((a, b) => a - b), minute: Number(minute) };
}

export const toCron = ({ hours, minute }: Schedule): string =>
  `${minute.toFixed(0)} ${hours.join(',')} * * *`;

const pad = (value: number): string => value.toFixed(0).padStart(2, '0');

export async function applySchedule({ hours, minute }: Schedule): Promise<void> {
  const calendar = `*-*-* ${hours.map((hour) => pad(hour)).join(',')}:${pad(minute)}:00`;
  await fsx.outputFile(TIMER_DROPIN, `[Timer]\nOnCalendar=\nOnCalendar=${calendar}\n`);
  await systemctl('daemon-reload');
  await systemctl('restart', TIMER_UNIT);
}
