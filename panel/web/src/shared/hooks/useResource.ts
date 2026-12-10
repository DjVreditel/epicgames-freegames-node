import { useState, useEffect, useRef, useCallback } from 'react';

import { errorMessage } from 'shared/helpers/errorMessage';

export function useResource<T>(load: () => Promise<T>, pollMs = 0) {
    const [data, setData] = useState<T>();
    const [error, setError] = useState<string | null>(null);
    const [isRefreshing, setRefreshing] = useState(false);
    const loadRef = useRef(load);
    useEffect(() => {
        loadRef.current = load;
    });

    const refresh = useCallback(async () => {
        setRefreshing(true);
        try {
            const value = await loadRef.current();
            setData(value);
            setError(null);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
        if (!pollMs) return;
        const tick = () => {
            if (document.visibilityState === 'visible') void refresh();
        };
        const timer = window.setInterval(tick, pollMs);
        document.addEventListener('visibilitychange', tick);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [refresh, pollMs]);

    return { data, error, isRefreshing, refresh, mutate: setData };
}
