// Browser tests (Playwright) for the real stack: starts the Flask API with a throw-away SQLite
// database on port 4181; it also serves the built website, so run `pnpm run build` first.
// On Windows it uses the installed Microsoft Edge, so no browser download is needed; choose
// another with PLAYWRIGHT_CHANNEL (e.g. chrome). Run from the project root: node_modules\.bin\playwright test
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const channel = process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined);
const dbFile = path.join(os.tmpdir(), `kawader-e2e-${process.pid}.sqlite3`).replace(/\\/g, '/');

export default defineConfig({
  testDir: './e2e',
  reporter: 'list',
  timeout: 120_000, // the first job/CV loads the SBERT model
  expect: { timeout: 45_000 },
  use: {
    baseURL: 'http://127.0.0.1:4181',
    browserName: 'chromium',
    channel: channel || undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/run-python.mjs -m waitress --host=127.0.0.1 --port=4181 --threads=4 --call flask_backend:create_app',
    env: {
      KAWADER_SKIP_DOTENV: '1', // never read the real .env / database
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? `sqlite:///${dbFile}`, // set E2E_DATABASE_URL to run on PostgreSQL
      SECRET_KEY: 'e2e-secret-key-0123456789abcdef0123456789',
      JWT_SECRET: 'e2e-jwt-secret-0123456789abcdef0123456789',
      UPLOAD_DIR: path.join(os.tmpdir(), `kawader-e2e-uploads-${process.pid}`),
      STATIC_DIR: path.resolve('frontend/dist'),
    },
    url: 'http://127.0.0.1:4181/api/health',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
