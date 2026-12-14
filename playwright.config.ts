import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  use: {
    baseURL: 'http://127.0.0.1:4178',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    viewport: { width: 1080, height: 660 },
    trace: 'retain-on-failure',
  },
  webServer: { command: 'pnpm exec vite preview --host 127.0.0.1 --port 4178 --strictPort', port: 4178 },
})
