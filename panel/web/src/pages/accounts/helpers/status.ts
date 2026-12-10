import { dateTime, relative } from 'shared/helpers/format';
import { type Account } from 'shared/services/api/types';

export type StatusTone = 'ok' | 'warn' | 'off';

export function accountStatus(account: Account): { label: string; tone: StatusTone } {
    if (!account.enabled) return { label: 'Выключен', tone: 'off' };
    if (account.pendingLogin) return { label: 'Нужен вход в Epic', tone: 'warn' };
    if (!account.auth.deviceAuth) return { label: 'Вход не выполнен', tone: 'warn' };
    const until = account.auth.refreshExpiresAt ?? account.auth.expiresAt;
    return { label: until ? `Вход до ${dateTime(until)}` : 'Вход выполнен', tone: 'ok' };
}

export function lastRunText(account: Account): string {
    const run = account.lastRun;
    if (!run) return 'Ещё не проверялся';
    const when = run.country ? `${relative(run.at)} · ${run.country}` : relative(run.at);
    if (!run.ok) return `${when} · ошибка: ${run.error ?? 'неизвестно'}`;
    return `${when} · ${run.claimable.length ? `получено: ${run.claimable.join(', ')}` : 'новых игр нет'}`;
}
