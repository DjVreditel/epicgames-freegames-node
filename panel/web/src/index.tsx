import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import ru from '@astryxdesign/core/locales/ru-RU.generated.js';
import { Theme } from '@astryxdesign/core/theme';
import { ToastViewport } from '@astryxdesign/core/Toast';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import Router from 'router/router';
import { tg } from 'shared/services/telegram';

import { arcadeTheme } from './theme';
import './index.css';

const BACKGROUND = '#09080f';

function Root() {
    useEffect(() => {
        if (!tg) return;
        tg.ready();
        tg.expand();
        tg.disableVerticalSwipes?.();
        tg.setHeaderColor?.(BACKGROUND);
        tg.setBackgroundColor?.(BACKGROUND);
    }, []);

    return (
        <InternationalizationProvider locale="ru-RU" messages={{ 'ru-RU': ru }}>
            <Theme theme={arcadeTheme} mode="dark">
                <ToastViewport position="topEnd" inset={{ top: 12 }}>
                    <Router />
                </ToastViewport>
            </Theme>
        </InternationalizationProvider>
    );
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Root />
    </StrictMode>,
);
