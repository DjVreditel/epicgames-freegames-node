import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { RotateCw, TriangleAlert } from 'lucide-react';

import Icon from 'shared/components/Icon';

export default function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
        <div className="center-state">
            <EmptyState
                icon={<Icon icon={TriangleAlert} size={24} />}
                title="Не получилось загрузить"
                description={message}
                actions={<Button label="Повторить" icon={<Icon icon={RotateCw} size={16} />} onClick={onRetry} />}
            />
        </div>
    );
}
