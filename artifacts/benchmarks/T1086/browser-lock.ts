import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';

const POLL_MS = 5000;
/** A lock without its owner record is abandoned after this long (the owner died while writing). */
const ABANDONED_MS = 60000;

interface Owner {
  pid: number;
  host: string;
  cwd?: string;
}

function lockDirectory() {
  const common = execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' });
  return path.resolve(common.trim(), 'haeram', 'e2e-lock');
}
function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}
function ownerOf(lock: string): Owner | undefined {
  try {
    return JSON.parse(readFileSync(path.join(lock, 'owner.json'), 'utf8')) as Owner;
  } catch {
    return undefined;
  }
}
/** A lock left by a run that is gone from this host, or one that never got its record. */
function abandoned(lock: string, owner: Owner | undefined) {
  if (owner) return owner.host === hostname() && !alive(owner.pid);
  try {
    return Date.now() - statSync(lock).mtimeMs > ABANDONED_MS;
  } catch {
    return false;
  }
}

/** Serialize local replays across worktrees, including those using the original lock path. */
export async function acquireBrowserLock() {
  if (process.env.CI || process.env.E2E_LOCK === 'off') return;
  const lock = lockDirectory();
  mkdirSync(path.dirname(lock), { recursive: true });
  let told = false;
  for (;;) {
    try {
      mkdirSync(lock);
      const owner: Owner = { pid: process.pid, host: hostname(), cwd: process.cwd() };
      writeFileSync(path.join(lock, 'owner.json'), JSON.stringify(owner));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const owner = ownerOf(lock);
      if (abandoned(lock, owner)) {
        rmSync(lock, { recursive: true, force: true });
        continue;
      }
      if (!told) {
        console.error(JSON.stringify({ waitingForLock: lock, owner }));
        told = true;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
  }
  return () => rmSync(lock, { recursive: true, force: true });
}
