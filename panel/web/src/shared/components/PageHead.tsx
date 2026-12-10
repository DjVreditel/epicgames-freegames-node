import { type ReactNode } from 'react';

export default function PageHead({
    eyebrow,
    title,
    meta,
    action,
}: {
    eyebrow?: string;
    title: string;
    meta?: ReactNode;
    action?: ReactNode;
}) {
    return (
        <header className="page-head">
            <div className="page-head-text">
                {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                <h1 className="page-title">{title}</h1>
                {meta && <div className="meta">{meta}</div>}
            </div>
            {action}
        </header>
    );
}
