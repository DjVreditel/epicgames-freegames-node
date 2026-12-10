import { type ReactNode } from 'react';

export default function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
    return (
        <section className="section">
            <div className="section-head">
                <h2 className="section-title">{title}</h2>
                {aside}
            </div>
            {children}
        </section>
    );
}
