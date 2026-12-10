import { useCallback } from 'react';
import { useToast } from '@astryxdesign/core/Toast';

import { haptic } from 'shared/services/telegram';

export function useNotify() {
    const toast = useToast();
    return useCallback(
        (body: string, kind: 'ok' | 'error' = 'ok') => {
            haptic(kind === 'ok' ? 'success' : 'error');
            toast({
                body,
                type: kind === 'error' ? 'error' : 'info',
                autoHideDuration: kind === 'error' ? 6000 : 2500,
            });
        },
        [toast],
    );
}
