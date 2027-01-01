import { delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Holds a stand-in for osascript, so that no test shows a notification on the desktop.
const fakeBin = fileURLToPath(new URL('./tests/fixtures/bin', import.meta.url));

export default defineConfig({ test: {
  include: ['tests/**/*.test.ts'], testTimeout: 30000,
  env: { PATH: `${fakeBin}${delimiter}${process.env.PATH ?? ''}` },
} });
