import { createContext, useContext } from 'react';

import { type Overview } from 'shared/services/api/types';

export type ScanState = {
    overview?: Overview;
    error: string | null;
    isRunning: boolean;
    finishedCount: number;
    refresh: () => Promise<void>;
    start: (email?: string) => Promise<void>;
};

export const ScanContext = createContext<ScanState | null>(null);

export function useScan(): ScanState {
    const value = useContext(ScanContext);
    if (!value) throw new Error('ScanContext is missing');
    return value;
}
