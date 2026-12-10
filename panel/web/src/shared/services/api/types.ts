export type RunEntry = {
    at: string;
    email: string;
    ok: boolean;
    claimable: string[];
    country?: string;
    error?: string;
    durationMs: number;
};

export type Account = {
    email: string;
    enabled: boolean;
    auth: { deviceAuth: boolean; expiresAt?: string; refreshExpiresAt?: string };
    pendingLogin?: { url: string; since: string };
    lastRun?: RunEntry;
};

export type Schedule = { hours: number[]; minute: number };

export type Overview = {
    scan: { running: boolean; email?: string; startedAt?: string };
    nextRun?: string;
    lastRun?: string;
    schedule: Schedule;
    accounts: number;
    skipClaimedElsewhere: boolean;
    primaryAccount?: string;
};

export type FreeGame = {
    title: string;
    image?: string;
    url: string;
    startsAt?: string;
    endsAt?: string;
    upcoming: boolean;
};

export type Me = { id: number; name?: string };
