import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Send } from 'lucide-react';

import Icon from 'shared/components/Icon';
import { useBackButton } from 'shared/hooks/useBackButton';
import { useSwipeTabs } from 'shared/hooks/useSwipeTabs';
import { UNAUTHORIZED_EVENT } from 'shared/services/api';
import { haptic } from 'shared/services/telegram';

import AccountsPage from 'pages/accounts';
import JournalPage from 'pages/journal';
import OverviewPage from 'pages/overview';
import ScanProvider from 'router/components/ScanProvider';
import { TAB_IDS, TABS, type Tab } from 'router/constants/tabs';

const BOT_URL = 'https://t.me/autoGameClaimerBot';

export default function Router() {
    const [tab, setTab] = useState<Tab>('overview');
    const [history, setHistory] = useState<Tab[]>([]);
    const [isDenied, setDenied] = useState(false);

    useBackButton(history.length > 0, () => {
        setTab(history[history.length - 1]);
        setHistory(history.slice(0, -1));
        window.scrollTo({ top: 0 });
    });

    const open = (id: Tab) => {
        if (id === tab) return;
        haptic('select');
        setHistory([...history, tab]);
        setTab(id);
        window.scrollTo({ top: 0 });
    };

    const swipe = useSwipeTabs(TAB_IDS, tab, open);

    const renderPage = (id: Tab) => {
        if (id === 'overview') return <OverviewPage />;
        if (id === 'accounts') return <AccountsPage />;
        return <JournalPage />;
    };

    useEffect(() => {
        const deny = () => setDenied(true);
        window.addEventListener(UNAUTHORIZED_EVENT, deny);
        return () => window.removeEventListener(UNAUTHORIZED_EVENT, deny);
    }, []);

    if (isDenied) {
        return (
            <div className="center-state">
                <EmptyState
                    icon={<Icon icon={Send} size={24} />}
                    title="Откройте панель из бота @autoGameClaimerBot"
                    description="Панель доступна только владельцу бота: откройте её кнопкой в Telegram"
                    actions={<Button label="Открыть бота" variant="primary" href={BOT_URL} />}
                />
            </div>
        );
    }

    return (
        <ScanProvider>
            <div className="app" ref={swipe.ref}>
                <main key={tab} ref={swipe.pane} className={`page${swipe.isDragging ? ' dragging' : ''}`} style={swipe.style}>
                    {renderPage(tab)}
                    {swipe.peek && (
                        <div className={`page peek ${swipe.peek.side}`} aria-hidden inert>
                            {renderPage(swipe.peek.tab)}
                        </div>
                    )}
                </main>
                <nav className="tabbar" aria-label="Разделы">
                    <div className="tabbar-inner" data-swipe-track>
                        <span
                            className={`tab-indicator${swipe.isDragging ? ' dragging' : ''}`}
                            style={{ translate: `calc(${TAB_IDS.indexOf(tab) + swipe.progress} * 100%)` }}
                        />
                        {TABS.map(({ id, label, icon }) => (
                            <button
                                key={id}
                                type="button"
                                className="tab"
                                aria-current={tab === id ? 'page' : undefined}
                                onClick={() => open(id)}
                            >
                                <Icon icon={icon} size={20} />
                                {label}
                            </button>
                        ))}
                    </div>
                </nav>
            </div>
        </ScanProvider>
    );
}
