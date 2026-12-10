import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

type Step = 1 | -1;

export function useSwipeTabs<T extends string>(tabs: readonly T[], tab: T, onChange: (next: T) => void, isEnabled = true) {
    const [offset, setOffset] = useState<number | null>(null);
    const [peekStep, setPeekStep] = useState<Step | null>(null);

    const ref = useRef<HTMLDivElement>(null);
    const paneEl = useRef<HTMLElement | null>(null);
    const pane = useCallback((el: HTMLElement | null) => {
        paneEl.current = el;
    }, []);
    const prevTab = useRef(tab);
    const enterFrom = useRef<number | null>(null);
    const latest = useRef({ tabs, tab, onChange, isEnabled });

    useEffect(() => {
        latest.current = { tabs, tab, onChange, isEnabled };
    });

    useLayoutEffect(() => {
        const prev = prevTab.current;
        prevTab.current = tab;
        const from = enterFrom.current ?? (tabs.indexOf(tab) > tabs.indexOf(prev) ? 40 : -40);
        enterFrom.current = null;
        if (prev === tab || !paneEl.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        paneEl.current.animate(
            [
                { translate: `${from}px`, opacity: Math.abs(from) < 100 ? 0 : 1 },
                { translate: '0px', opacity: 1 },
            ],
            { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
        );
    }, [tab, tabs]);

    useEffect(() => {
        const root: HTMLElement | null = ref.current?.closest('dialog') ?? ref.current;
        if (!root) return;
        const layer = root.closest('dialog');
        let start: { x: number; y: number; t: number; segment: number | null } | null = null;
        let axis: 'x' | 'y' | null = null;
        let dx = 0;
        let settle: number | undefined;

        const next = (step: Step) => {
            const { tabs, tab, isEnabled } = latest.current;
            return isEnabled ? tabs[tabs.indexOf(tab) + step] : undefined;
        };

        const onStart = (e: TouchEvent) => {
            const target = e.target instanceof Element ? e.target : null;
            const ignored = !target || target.closest('input, textarea') || target.closest('dialog') !== layer;
            const track = target?.closest<HTMLElement>('[data-swipe-track]');
            window.clearTimeout(settle);
            start = ignored
                ? null
                : {
                      x: e.touches[0].clientX,
                      y: e.touches[0].clientY,
                      t: e.timeStamp,
                      segment: track ? track.clientWidth / latest.current.tabs.length : null,
                  };
            axis = null;
            dx = 0;
        };

        const onMove = (e: TouchEvent) => {
            if (!start) return;
            const mx = e.touches[0].clientX - start.x;
            const my = e.touches[0].clientY - start.y;
            if (!axis) {
                if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
                axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
            }
            if (axis !== 'x') return;
            e.preventDefault();
            e.stopPropagation();
            const width = paneEl.current?.clientWidth || root.clientWidth;
            const moved = start.segment ? Math.max(-width, Math.min(width, (-mx / start.segment) * width)) : mx;
            const step: Step = moved < 0 ? 1 : -1;
            dx = next(step) ? moved : moved * 0.25;
            setPeekStep(next(step) ? step : null);
            setOffset(dx);
        };

        const onEnd = (e: TouchEvent) => {
            if (axis === 'x' && start) {
                e.stopPropagation();
                const step: Step = dx < 0 ? 1 : -1;
                const target = next(step);
                const fling = Math.abs(dx) > 30 && Math.abs(dx) / Math.max(1, e.timeStamp - start.t) > 0.5;
                const share = start.segment ? 0.5 : 0.25;
                if (target && (Math.abs(dx) > (paneEl.current?.clientWidth || root.clientWidth) * share || fling)) {
                    const peekEl = paneEl.current?.querySelector<HTMLElement>(':scope > .peek');
                    enterFrom.current = dx + (peekEl?.offsetLeft ?? step * root.clientWidth);
                    setPeekStep(null);
                    latest.current.onChange(target);
                } else {
                    settle = window.setTimeout(() => setPeekStep(null), 260);
                }
            }
            setOffset(null);
            start = null;
            axis = null;
        };

        root.addEventListener('touchstart', onStart, { capture: true, passive: true });
        root.addEventListener('touchmove', onMove, { capture: true, passive: false });
        root.addEventListener('touchend', onEnd, { capture: true });
        root.addEventListener('touchcancel', onEnd, { capture: true });
        return () => {
            window.clearTimeout(settle);
            root.removeEventListener('touchstart', onStart, { capture: true });
            root.removeEventListener('touchmove', onMove, { capture: true });
            root.removeEventListener('touchend', onEnd, { capture: true });
            root.removeEventListener('touchcancel', onEnd, { capture: true });
        };
    }, []);

    const peek = peekStep && isEnabled ? tabs[tabs.indexOf(tab) + peekStep] : undefined;

    const width = paneEl.current?.clientWidth || 1;

    return {
        ref,
        progress: offset === null ? 0 : Math.max(-1, Math.min(1, -offset / width)),
        peek: peek && peekStep ? { tab: peek, side: peekStep > 0 ? 'next' : 'prev' } : null,
        pane,
        isDragging: offset !== null,
        style: offset === null ? undefined : { translate: `${offset}px` },
    };
}
