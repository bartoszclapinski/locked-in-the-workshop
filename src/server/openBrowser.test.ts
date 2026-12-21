import { describe, expect, it, vi } from 'vitest';
import { openCommand, runOpener } from './openBrowser';

const URL = 'http://localhost:3000/tv/';

describe('openCommand', () => {
  it('uses `start` of cmd on Windows, with an empty title of the window', () => {
    expect(openCommand('win32', URL)).toEqual({
      command: 'cmd.exe',
      args: ['/d', '/c', 'start', '', URL],
    });
  });

  it('uses `open` on macOS', () => {
    expect(openCommand('darwin', URL)).toEqual({ command: 'open', args: [URL] });
  });

  it('uses `xdg-open` on Linux', () => {
    expect(openCommand('linux', URL)).toEqual({ command: 'xdg-open', args: [URL] });
  });
});

/** Real processes, but never a browser. */
describe('runOpener', () => {
  const node = (script: string) => ({ command: process.execPath, args: ['-e', script] });
  /** Long enough for a second call to be noticed. */
  const aMoment = () => new Promise((resolve) => setTimeout(resolve, 300));

  it.each([
    ['a command that does not exist', { command: 'no-such-command-033', args: [] }],
    ['a command that fails', node('process.exit(3)')],
    ['a command that cannot be started at all', { command: 'bad\0name', args: [] }],
  ])('reports %s exactly once', async (_name, command) => {
    const onFailure = vi.fn();
    runOpener(command, onFailure);
    await vi.waitFor(() => expect(onFailure).toHaveBeenCalled(), { timeout: 5000 });
    await aMoment();
    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('says nothing when the command works', async () => {
    const onFailure = vi.fn();
    runOpener(node('process.exit(0)'), onFailure);
    await aMoment();
    await aMoment();
    expect(onFailure).not.toHaveBeenCalled();
  });
});
