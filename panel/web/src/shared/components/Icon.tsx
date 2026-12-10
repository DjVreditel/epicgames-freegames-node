import { type LucideIcon } from 'lucide-react';

export default function Icon({ icon: Glyph, size = 18 }: { icon: LucideIcon; size?: number }) {
    return <Glyph size={size} strokeWidth={1.5} aria-hidden />;
}
