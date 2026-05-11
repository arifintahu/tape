#!/usr/bin/env node
/**
 * Cross-platform: run the RL demo (uses the listener's venv since
 * tape-rl-demo + tape-sdk are installed editable there).
 *
 * Usage:  pnpm run rl-demo                        # synthetic supervisor
 *         pnpm run rl-demo -- --tape --trader 0xa1f2…
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

const repo = resolve(import.meta.dirname, '..');
const listenerVenv = join(repo, 'services', 'listener', '.venv');
const isWindows = process.platform === 'win32';
const py = join(
  listenerVenv,
  isWindows ? 'Scripts' : 'bin',
  isWindows ? 'python.exe' : 'python',
);

if (!existsSync(py)) {
  console.error(`  no venv at ${py}`);
  console.error(`  run:  pnpm run setup:py`);
  process.exit(1);
}

const args = ['-m', 'tape_demo.run', ...process.argv.slice(2)];
const proc = spawn(py, args, {
  cwd: join(repo, 'services', 'demo'),
  stdio: 'inherit',
});
proc.on('exit', (code) => process.exit(code ?? 0));
