const dateTimeFmt = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const dayTimeFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function dateTime(iso?: string): string {
    return iso ? dateTimeFmt.format(new Date(iso)).replace(',', ' в') : '-';
}

export function day(iso?: string): string {
    return iso ? dayFmt.format(new Date(iso)) : '-';
}

export function dayTime(iso?: string): string {
    return iso ? dayTimeFmt.format(new Date(iso)).replace(',', ' в') : '-';
}

export function relative(iso?: string, now = Date.now()): string {
    if (!iso) return '';
    const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
    const abs = Math.abs(minutes);
    if (abs < 1) return 'сейчас';
    const span = abs < 60 ? `${abs} мин` : `${Math.floor(abs / 60)} ч${abs % 60 ? ` ${abs % 60} мин` : ''}`;
    if (abs >= 48 * 60) return minutes > 0 ? `через ${Math.round(abs / 1440)} дн` : `${Math.round(abs / 1440)} дн назад`;
    return minutes > 0 ? `через ${span}` : `${span} назад`;
}

export function duration(ms: number): string {
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds} с`;
    return `${Math.floor(seconds / 60)} мин ${seconds % 60} с`;
}

export function plural(n: number, one: string, few: string, many: string): string {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
}
