#!/usr/bin/env node
/**
 * Cross-platform: create the listener venv and install the listener +
 * sdk + demo as editable packages with their dev extras.
 *
 * Why a script: `python -m venv` works the same on Windows + POSIX, but the
 * resulting `pip` lives at `.venv/Scripts/pip.exe` on Windows and
 * `.venv/bin/pip` on POSIX. A pnpm script string can't branch per OS — so
 * we do the few lines of branching here.
 *
 * Usage:  pnpm run setup:py
 */

import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';

const repo = resolve(import.meta.dirname, '..');
const listenerDir = join(repo, 'services', 'listener');
const venvDir = join(listenerDir, '.venv');

const isWindows = process.platform === 'win32';
const venvBin = join(venvDir, isWindows ? 'Scripts' : 'bin');
const pip = join(venvBin, isWindows ? 'pip.exe' : 'pip');

function run(cmd, opts = {}) {
  console.log(`\n  $ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', ...opts });
}

function pipBin() {
  if (!existsSync(pip)) {
    throw new Error(`expected pip at ${pip} — venv creation failed?`);
  }
  return pip;
}

const py = process.env.PYTHON || (isWindows ? 'python' : 'python3');

if (!existsSync(venvDir)) {
  run(`${py} -m venv .venv`, { cwd: listenerDir });
} else {
  console.log(`  venv exists at ${venvDir} — skipping creation`);
}

// Always upgrade pip — old pip versions can't do PEP 660 editable installs.
run(`"${pipBin()}" install --upgrade pip`);

// Listener (with dev extras: pytest, ruff, mypy, …).
run(`"${pipBin()}" install -e "${listenerDir}[dev]"`);

// Cross-package siblings.
run(
  `"${pipBin()}" install numpy matplotlib ` +
    `-e "${join(repo, 'packages', 'sdk')}" ` +
    `-e "${join(repo, 'services', 'demo')}"`,
);

console.log(`\n  ✓ python venv ready at ${venvDir}`);
console.log(`  next:  pnpm run dev:listener   #  http://localhost:8000`);
