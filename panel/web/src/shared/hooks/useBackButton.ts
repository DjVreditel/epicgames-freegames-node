import { useEffect, useRef } from 'react';

import { tg } from 'shared/services/telegram';

const stack: { current: () => void }[] = [];

const sync = () => (stack.length ? tg?.BackButton.show() : tg?.BackButton.hide());

tg?.BackButton.onClick(() => stack[stack.length - 1]?.current());

export function useBackButton(isActive: boolean, onBack: () => void) {
    const handler = useRef(onBack);

    useEffect(() => {
        handler.current = onBack;
    });

    useEffect(() => {
        if (!isActive) return;
        stack.push(handler);
        sync();
        return () => {
            stack.splice(stack.indexOf(handler), 1);
            sync();
        };
    }, [isActive]);
}
