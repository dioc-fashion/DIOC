import { spawn } from 'node:child_process';
import {
  closeSync,
  existsSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const nestedScript = process.argv[2];
const npmCli = process.env.npm_execpath;

if (!nestedScript || !npmCli) {
  console.error('Run this script through an npm Cloudflare task script.');
  process.exit(2);
}

const lockPath = resolve('.dioc-cloudflare-task.lock');
const inheritedToken = process.env.DIOC_CLOUDFLARE_TASK_TOKEN;
const token = inheritedToken ?? randomUUID();
const lockRecord = {
  token,
  pid: process.pid,
  startedAt: new Date().toISOString(),
  task: nestedScript,
};

let lockFd;
const ownsLock = inheritedToken === undefined;
if (ownsLock) {
  try {
    lockFd = openSync(lockPath, 'wx');
    writeFileSync(lockFd, JSON.stringify(lockRecord, null, 2));
  } catch (error) {
    if (lockFd !== undefined) closeSync(lockFd);
    if (error?.code === 'EEXIST') {
      let owner = 'owner information unavailable';
      try {
        const existing = JSON.parse(readFileSync(lockPath, 'utf8'));
        owner = `PID ${existing.pid ?? 'unknown'} running ${existing.task ?? 'a Cloudflare task'} since ${existing.startedAt ?? 'an unknown time'}`;
      } catch {}
      console.error(`A DIOC build or Cloudflare task is already locked (${owner}). Wait for it to finish. If it crashed, confirm no build/deploy process remains before removing ${lockPath}.`);
      process.exit(1);
    }
    throw error;
  }
} else {
  let active;
  try {
    active = JSON.parse(readFileSync(lockPath, 'utf8'));
  } catch {
    console.error('This build inherited a DIOC task token, but its parent lock is missing or unreadable.');
    process.exit(1);
  }
  if (active.token !== inheritedToken) {
    console.error('This build inherited a DIOC task token that does not match the active lock.');
    process.exit(1);
  }
}

const child = spawn(process.execPath, [npmCli, 'run', nestedScript], {
  cwd: process.cwd(),
  env: { ...process.env, DIOC_CLOUDFLARE_TASK_TOKEN: token },
  stdio: 'inherit',
  windowsHide: true,
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (child.exitCode === null && !child.killed) child.kill(signal);
  });
}

let exitCode = 1;
try {
  exitCode = await new Promise((resolveExit, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      resolveExit(signal ? 1 : (code ?? 1));
    });
  });
} finally {
  if (ownsLock) closeSync(lockFd);
  if (ownsLock && existsSync(lockPath)) {
    try {
      const current = JSON.parse(readFileSync(lockPath, 'utf8'));
      if (current.token === token) unlinkSync(lockPath);
    } catch (error) {
      if (error?.code !== 'ENOENT') console.error(`Could not safely clear ${lockPath}: ${error.message}`);
    }
  }
}

process.exitCode = exitCode;
