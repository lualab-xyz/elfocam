import { defineConfig } from '@playwright/test'

const origin = 'http://127.0.0.1:5174'
const basePath = '/api/proxy/ElfoCam/elfocam/'

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `${origin}${basePath}`,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
      args: [
        '--no-sandbox',
        '--disable-gpu',
        '--disable-features=AudioServiceOutOfProcess',
        '--autoplay-policy=no-user-gesture-required',
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
      ],
    },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174 --bypass-lock',
    url: `${origin}${basePath}`,
    env: { VITE_BASE_PATH: basePath },
    reuseExistingServer: true,
  },
})
