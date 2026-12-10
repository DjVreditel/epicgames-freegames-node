import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
    base: '/',
    plugins: [react()],
    resolve: {
        alias: Object.fromEntries(
            ['pages', 'router', 'shared'].map(dir => [dir, fileURLToPath(new URL(`./src/${dir}`, import.meta.url))]),
        ),
    },
    build: {
        target: 'es2022',
        assetsInlineLimit: 0,
        chunkSizeWarningLimit: 1500,
    },
    server: {
        proxy: { '/api': process.env.PANEL_API ?? 'http://127.0.0.1:8083' },
    },
});
