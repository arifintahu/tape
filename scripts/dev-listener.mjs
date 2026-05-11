#!/usr/bin/env node
/**
 * Cross-platform: boot the listener with reload via the listener's venv.
 * Picks the right `python.exe` / `python` path per OS so a pnpm script
 * string can launch the listener portably.
 *
 * Usage:  pnpm run dev:listener
 *         pnpm run dev:listener -- --port 8001
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

const repo = resolve(import.meta.dirname, '..');
const listenerDir = join(repo, 'services', 'listener');
const isWindows = process.platform === 'win32';
const py = join(
  listenerDir,
  '.venv',
  isWindows ? 'Scripts' : 'bin',
  isWindows ? 'python.exe' : 'python',
);

if (!existsSync(py)) {
  console.error(`  no venv at ${py}`);
  console.error(`  run:  pnpm run setup:py`);
  process.exit(1);
}

const argv = process.argv.slice(2);
const port = argv.includes('--port')
  ? argv[argv.indexOf('--port') + 1]
  : '8000';
const extra = argv.filter((_, i, a) => i !== a.indexOf('--port') && i !== a.indexOf('--port') + 1);

const args = [
  '-m', 'uvicorn',
  'tape_listener.main:app',
  '--reload',
  '--host', '127.0.0.1',
  '--port', String(port),
  ...extra,
];

console.log(`  starting listener on http://127.0.0.1:${port} (Ctrl-C to stop)\n`);

const proc = spawn(py, args, { cwd: listenerDir, stdio: 'inherit' });
proc.on('exit', (code) => process.exit(code ?? 0));

// Forward signals so Ctrl-C kills the listener cleanly on Windows + POSIX.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => proc.kill(sig));
}
