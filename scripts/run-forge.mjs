#!/usr/bin/env node
/**
 * Cross-platform forge wrapper. Locates forge in this order:
 *   1. $FORGE_BIN env override
 *   2. PATH
 *   3. ~/.foundry/bin/forge[.exe] (the foundryup install location)
 *
 * Why: Foundry installs to `~/.foundry/bin` and asks the user to add it to
 * PATH, but Windows installers often don't update Git Bash's PATH cleanly.
 * Also, pnpm spawns scripts through the parent shell — if `forge` is on
 * PATH in your interactive shell but not the parent that pnpm inherited,
 * `pnpm run test:contracts` fails. This wrapper makes it just work.
 */

import { execSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const isWindows = process.platform === 'win32';
const forgeName = isWindows ? 'forge.exe' : 'forge';

function fromEnv() {
  const v = process.env.FORGE_BIN;
  return v && existsSync(v) ? v : null;
}

function fromPath() {
  try {
    const cmd = isWindows ? `where ${forgeName}` : `command -v ${forgeName}`;
    const out = execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const first = out.split(/\r?\n/)[0]?.trim();
    return first && existsSync(first) ? first : null;
  } catch {
    return null;
  }
}

function fromFoundryup() {
  const candidate = join(homedir(), '.foundry', 'bin', forgeName);
  return existsSync(candidate) ? candidate : null;
}

const forge = fromEnv() ?? fromPath() ?? fromFoundryup();
if (!forge) {
  console.error('  forge not found. install:  curl -L https://foundry.paradigm.xyz | bash && foundryup');
  console.error('  or override with: FORGE_BIN=/path/to/forge pnpm run …');
  process.exit(127);
}

const proc = spawn(forge, process.argv.slice(2), { stdio: 'inherit' });
proc.on('exit', (code) => process.exit(code ?? 0));
