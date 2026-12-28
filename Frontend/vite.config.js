import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [react()],
    // Port 3000 is the address the API allows by default. 127.0.0.1 keeps the dev server on this
    // computer only, and works for both http://localhost:3000 and http://127.0.0.1:3000.
    server: { host: '127.0.0.1', port: 3000, strictPort: true },
    preview: { host: '127.0.0.1', port: 3000, strictPort: true },
    build: { outDir: 'build' },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './src/setupTests.js',
        mockReset: true,
    },
});
