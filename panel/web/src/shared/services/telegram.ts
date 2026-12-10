type HapticStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';

interface TelegramWebApp {
    initData: string;
    ready(): void;
    expand(): void;
    setHeaderColor?(color: string): void;
    setBackgroundColor?(color: string): void;
    disableVerticalSwipes?(): void;
    openLink(url: string): void;
    BackButton: {
        show(): void;
        hide(): void;
        onClick(cb: () => void): void;
    };
    HapticFeedback?: {
        impactOccurred(style: HapticStyle): void;
        notificationOccurred(type: 'error' | 'success' | 'warning'): void;
        selectionChanged(): void;
    };
}

declare global {
    interface Window {
        Telegram?: { WebApp?: TelegramWebApp };
    }
}

export const tg: TelegramWebApp | undefined = window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : undefined;

export function haptic(kind: 'tap' | 'success' | 'error' | 'select') {
    const h = tg?.HapticFeedback;
    if (!h) return;
    if (kind === 'tap') h.impactOccurred('light');
    else if (kind === 'select') h.selectionChanged();
    else h.notificationOccurred(kind);
}

export function openLink(url: string) {
    if (tg) tg.openLink(url);
    else window.open(url, '_blank', 'noopener,noreferrer');
}
