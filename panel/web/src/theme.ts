import { themePalette } from '@astryxdesign/core/palette';
import { defineTheme } from '@astryxdesign/core/theme';

const sans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const arcadeTheme = defineTheme({
    name: 'arcade',
    palette: themePalette({ accent: '#8b5cf6', neutral: '#6e6789', success: '#22c55e', danger: '#f43f5e', vibrancy: 70 }),
    typography: {
        scale: { base: 15, ratio: 1.25 },
        body: { family: 'Onest Variable', fallbacks: sans },
        heading: { family: 'Unbounded Variable', fallbacks: sans, weights: { 1: 'bold', 2: 'bold', 3: 'bold' } },
        code: { family: 'ui-monospace', fallbacks: '"Cascadia Code", "SF Mono", Consolas, monospace' },
    },
    radius: { base: 6, multiplier: 1.5 },
    components: {
        'toggle-button': {
            'isPressed:true': {
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-on-accent)',
                boxShadow: '0 0 14px -2px #8b5cf6aa',
            },
        },
    },
    tokens: {
        '--color-background-body': ['#f5f3fb', '#09080f'],
        '--color-background-card': ['#ffffff', '#13111d'],
        '--color-background-surface': ['#ffffff', '#1b1828'],
        '--color-background-popover': ['#ffffff', '#1b1828'],
        '--color-background-muted': ['#ece9f5', '#1b1828'],
        '--color-accent': ['#7c3aed', '#a78bfa'],
        '--color-text-accent': ['#6d28d9', '#c4b5fd'],
        '--color-border': ['#2a1f5c1a', '#a78bfa24'],
    },
});
