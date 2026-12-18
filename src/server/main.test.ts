import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:net';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

interface Run {
  code: number | null;
  stdout: string;
  stderr: string;
}

const children: ReturnType<typeof spawn>[] = [];
afterEach(() => {
  for (const child of children.splice(0)) child.kill();
});

/** Runs the real entry point with `tsx`; resolves on exit or once stdout matches `until`. */
function runMain(env: Record<string, string>, until?: RegExp): Promise<Run> {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server/main.ts'], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  const run: Run = { code: null, stdout: '', stderr: '' };
  return new Promise((resolve) => {
    child.stdout?.on('data', (chunk) => {
      run.stdout += String(chunk);
      if (until?.test(run.stdout)) resolve(run);
    });
    child.stderr?.on('data', (chunk) => (run.stderr += String(chunk)));
    child.on('exit', (code) => {
      run.code = code;
      resolve(run);
    });
  });
}

function occupyPort(): Promise<Server> {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '0.0.0.0', () => resolve(server));
  });
}

describe('main', () => {
  it('exits with a readable message when the port is busy', async () => {
    const blocker = await occupyPort();
    const port = (blocker.address() as AddressInfo).port;
    try {
      const run = await runMain({ PORT: String(port) });
      expect(run.code).toBe(1);
      expect(run.stderr).toContain(`Port ${port} is already in use`);
    } finally {
      blocker.close();
    }
  }, 15_000);

  it('starts in dev mode and says where it listens', async () => {
    const run = await runMain({ PORT: '0' }, /listening/);
    expect(run.code).toBeNull();
    expect(run.stdout).toMatch(/listening on port \d+/);
  }, 15_000);

  it('rejects an invalid PORT', async () => {
    const run = await runMain({ PORT: 'abc' });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain('PORT must be');
  }, 15_000);
});
