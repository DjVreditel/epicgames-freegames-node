import { type ReactNode } from 'react';
import { Info, type LucideIcon } from 'lucide-react';

export default function Notice({
    icon: Glyph = Info,
    tone,
    children,
}: {
    icon?: LucideIcon;
    tone?: 'warn';
    children: ReactNode;
}) {
    return (
        <div className={`notice${tone ? ` ${tone}` : ''}`}>
            <Glyph size={16} strokeWidth={1.75} aria-hidden />
            <div>{children}</div>
        </div>
    );
}
