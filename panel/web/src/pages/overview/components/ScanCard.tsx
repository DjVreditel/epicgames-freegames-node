import { Spinner } from '@astryxdesign/core/Spinner';
import { Zap } from 'lucide-react';

import ActionButton from 'shared/components/ActionButton';
import Icon from 'shared/components/Icon';
import { dateTime, plural, relative } from 'shared/helpers/format';
import { useScan } from 'shared/context/scan';
import { type Overview } from 'shared/services/api/types';

export default function ScanCard({ overview }: { overview: Overview }) {
    const scan = useScan();

    const { running, email, startedAt } = overview.scan;

    return (
        <div className={`panel scan${running ? ' running' : ''}`}>
            <div className="scan-status">
                {running ? <Spinner size="sm" /> : <span className="pulse" />}
                <div className="scan-text">
                    <span className="scan-title">{running ? 'Идёт проверка' : 'Ждёт расписания'}</span>
                    <span className="meta">
                        {running
                            ? `${email ?? 'все аккаунты'} · начата ${relative(startedAt)}`
                            : `${overview.accounts} ${plural(overview.accounts, 'аккаунт', 'аккаунта', 'аккаунтов')} в списке`}
                    </span>
                </div>
            </div>

            <div className="facts">
                <div className="fact">
                    <span className="fact-label">Следующая</span>
                    <span className="fact-value">{dateTime(overview.nextRun)}</span>
                    <span className="meta">{relative(overview.nextRun)}</span>
                </div>
                <div className="fact">
                    <span className="fact-label">Последняя</span>
                    <span className="fact-value">{dateTime(overview.lastRun)}</span>
                    <span className="meta">{relative(overview.lastRun)}</span>
                </div>
            </div>

            <ActionButton
                label="Проверить сейчас"
                variant="primary"
                size="lg"
                width="100%"
                icon={<Icon icon={Zap} size={18} />}
                isDisabled={running}
                action={() => scan.start()}
            />
        </div>
    );
}
