import { Gamepad2, ScrollText, Users } from 'lucide-react';

export type Tab = 'overview' | 'accounts' | 'journal';

export const TABS: { id: Tab; label: string; icon: typeof Gamepad2 }[] = [
    { id: 'overview', label: 'Обзор', icon: Gamepad2 },
    { id: 'accounts', label: 'Аккаунты', icon: Users },
    { id: 'journal', label: 'Журнал', icon: ScrollText },
];

export const TAB_IDS = TABS.map(t => t.id);
