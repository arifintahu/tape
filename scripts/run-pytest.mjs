#!/usr/bin/env node
/**
 * Cross-platform pytest invoker: finds the listener venv (the canonical
 * Python env for the whole repo) and runs `python -m pytest` with the
 * given args. Works from any CWD because the venv path is anchored to the
 * repo root.
 *
 * Usage (from a pnpm script):
 *   node ../../scripts/run-pytest.mjs tests/
 *   node ../../scripts/run-pytest.mjs tests/ --rootdir .
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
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

const proc = spawn(py, ['-m', 'pytest', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
proc.on('exit', (code) => process.exit(code ?? 0));
