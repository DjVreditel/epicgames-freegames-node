import { useState, useEffect, useRef, type ComponentProps } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Check } from 'lucide-react';

import Icon from 'shared/components/Icon';
import { errorMessage } from 'shared/helpers/errorMessage';
import { useNotify } from 'shared/hooks/useNotify';

export default function ActionButton({
    action,
    icon,
    ...rest
}: Omit<ComponentProps<typeof Button>, 'clickAction' | 'onClick'> & {
    action: () => Promise<unknown>;
}) {
    const notify = useNotify();
    const [done, setDone] = useState(false);
    const timer = useRef(0);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    return (
        <Button
            {...rest}
            icon={done ? <Icon icon={Check} size={16} /> : icon}
            clickAction={async () => {
                try {
                    await Promise.all([action(), new Promise(resolve => setTimeout(resolve, 600))]);
                    setDone(true);
                    window.clearTimeout(timer.current);
                    timer.current = window.setTimeout(() => setDone(false), 1500);
                } catch (e) {
                    notify(errorMessage(e), 'error');
                }
            }}
        />
    );
}
