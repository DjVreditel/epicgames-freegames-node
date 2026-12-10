import { CircleCheck, CircleX } from 'lucide-react';

import Icon from 'shared/components/Icon';
import { dateTime, duration } from 'shared/helpers/format';
import { type RunEntry } from 'shared/services/api/types';

export default function RunRow({ run }: { run: RunEntry }) {
    return (
        <div className="run">
            <span className={`run-icon ${run.ok ? 'ok' : 'fail'}`}>
                <Icon icon={run.ok ? CircleCheck : CircleX} size={18} />
            </span>
            <div className="row-main">
                <span className="row-title">{run.email}</span>
                <span className="meta">
                    {dateTime(run.at)} · {duration(run.durationMs)}
                </span>
                {run.claimable.length > 0 && (
                    <div className="claimed">
                        {run.claimable.map(title => (
                            <span key={title} className="chip">
                                {title}
                            </span>
                        ))}
                    </div>
                )}
                {run.ok && !run.claimable.length && <span className="row-sub">Новых игр нет</span>}
                {run.error && <span className="run-error">{run.error}</span>}
            </div>
        </div>
    );
}
