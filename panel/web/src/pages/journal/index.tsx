import { useEffect } from 'react';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { Spinner } from '@astryxdesign/core/Spinner';
import { RotateCw } from 'lucide-react';

import ActionButton from 'shared/components/ActionButton';
import Icon from 'shared/components/Icon';
import Notice from 'shared/components/Notice';
import PageHead from 'shared/components/PageHead';
import Section from 'shared/components/Section';
import { useScan } from 'shared/context/scan';
import { plural } from 'shared/helpers/format';
import { useResource } from 'shared/hooks/useResource';
import { api } from 'shared/services/api';

import LogTail from './components/LogTail';
import RunRow from './components/RunRow';

export default function JournalPage() {
    const scan = useScan();
    const runs = useResource(api.runs);
    const logs = useResource(api.logs, scan.isRunning ? 3000 : 0);
    const refreshRuns = runs.refresh;
    const refreshLogs = logs.refresh;

    const failed = runs.data?.filter(run => !run.ok).length ?? 0;

    useEffect(() => {
        if (!scan.finishedCount) return;
        void refreshRuns();
        void refreshLogs();
    }, [scan.finishedCount, refreshRuns, refreshLogs]);

    return (
        <>
            <PageHead
                eyebrow="История"
                title="Журнал"
                meta={runs.data && `${runs.data.length} ${plural(runs.data.length, 'запуск', 'запуска', 'запусков')}${failed ? ` · ${failed} с ошибкой` : ''}`}
            />

            <Section title="Запуски">
                {!runs.data && !runs.error && <Skeleton height={200} radius={4} />}
                {runs.error && <Notice>{runs.error}</Notice>}
                {runs.data && !runs.data.length && <span className="meta">Запусков ещё не было</span>}
                {runs.data && runs.data.length > 0 && (
                    <div className="panel rows">
                        {runs.data.map(run => (
                            <RunRow key={`${run.at}-${run.email}`} run={run} />
                        ))}
                    </div>
                )}
            </Section>

            <Section
                title="Лог"
                aside={
                    scan.isRunning ? (
                        <span className="live">
                            <Spinner size="sm" /> обновляется
                        </span>
                    ) : (
                        <ActionButton
                            label="Обновить"
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={RotateCw} size={14} />}
                            action={refreshLogs}
                        />
                    )
                }
            >
                {logs.data ? <LogTail lines={logs.data} /> : logs.error ? <Notice>{logs.error}</Notice> : <Skeleton height={240} radius={4} />}
            </Section>
        </>
    );
}
