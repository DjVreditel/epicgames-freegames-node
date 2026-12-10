import { useEffect, useRef } from 'react';

export default function LogTail({ lines }: { lines: string[] }) {
    const ref = useRef<HTMLPreElement>(null);

    useEffect(() => {
        if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
    }, [lines]);

    return (
        <pre ref={ref} className="log">
            {lines.length ? lines.join('\n') : 'Лог пуст'}
        </pre>
    );
}
