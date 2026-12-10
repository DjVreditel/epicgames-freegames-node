import { type Account, type FreeGame, type Me, type Overview, type RunEntry, type Schedule } from 'shared/services/api/types';
import { tg } from 'shared/services/telegram';

export const UNAUTHORIZED_EVENT = 'panel:unauthorized';

export class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (tg) headers.Authorization = `tma ${tg.initData}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let res: Response;
    try {
        res = await fetch(`/api/${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
            credentials: 'same-origin',
            cache: 'no-store',
        });
    } catch {
        throw new ApiError(0, 'Нет связи с сервером');
    }
    if (res.status === 401 && !tg) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    const text = await res.text();
    if (!res.ok) {
        let error: unknown;
        try {
            error = JSON.parse(text).error;
        } catch {
            error = undefined;
        }
        throw new ApiError(res.status, typeof error === 'string' ? error : `Ошибка ${res.status}`);
    }
    return JSON.parse(text || 'null');
}

const accountPath = (email: string) => `accounts/${encodeURIComponent(email)}`;

export const api = {
    me: () => request<Me>('GET', 'me'),
    overview: () => request<Overview>('GET', 'overview'),
    games: () => request<FreeGame[]>('GET', 'games'),
    accounts: () => request<Account[]>('GET', 'accounts'),
    addAccount: (email: string) => request<Account>('POST', 'accounts', { email }),
    updateAccount: (email: string, patch: { email?: string; enabled?: boolean }) =>
        request<Account>('PUT', accountPath(email), patch),
    removeAccount: (email: string) => request<void>('DELETE', accountPath(email)),
    scan: (email?: string) => request<{ started: boolean }>('POST', 'scan', email ? { email } : {}),
    runs: () => request<RunEntry[]>('GET', 'runs?limit=50'),
    logs: () => request<{ lines: string[] }>('GET', 'logs?lines=300').then(r => r.lines),
    setSchedule: (schedule: Schedule) => request<Schedule>('PUT', 'schedule', schedule),
    setSettings: (patch: { skipClaimedElsewhere?: boolean; primaryAccount?: string }) =>
        request<{ skipClaimedElsewhere: boolean; primaryAccount?: string }>('PUT', 'settings', patch),
};
