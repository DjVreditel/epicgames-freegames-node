import { useState, type ReactNode } from 'react';

import { ScanContext } from 'shared/context/scan';
import { useResource } from 'shared/hooks/useResource';
import { api } from 'shared/services/api';

export default function ScanProvider({ children }: { children: ReactNode }) {
    const [wasRunning, setWasRunning] = useState(false);
    const [finishedCount, setFinishedCount] = useState(0);

    const overview = useResource(api.overview, wasRunning ? 3000 : 30000);

    const isRunning = overview.data?.scan.running ?? false;

    if (isRunning !== wasRunning) {
        setWasRunning(isRunning);
        if (!isRunning) setFinishedCount(finishedCount + 1);
    }

    const start = async (email?: string) => {
        await api.scan(email);
        await overview.refresh();
    };

    return (
        <ScanContext
            value={{
                overview: overview.data,
                error: overview.error,
                isRunning,
                finishedCount,
                refresh: overview.refresh,
                start,
            }}
        >
            {children}
        </ScanContext>
    );
}
