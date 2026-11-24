/* `defineConfig` comes from vitest/config so the `test` block below type-checks;
   it is a superset of Vite's own and changes nothing about the build. */
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  test: {
    /* The suite covers the service and permission layers, which are pure
       TypeScript — no DOM needed, so no jsdom cost. */
    environment: 'node',
    include: ['src/**/*.test.ts'],
    /* Each file gets a fresh module registry, so the in-memory store in
       `services/store.ts` does not leak between files. */
    isolate: true,
  },
})
