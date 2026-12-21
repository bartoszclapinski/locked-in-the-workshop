import { spawn } from 'node:child_process';

export interface OpenCommand {
  readonly command: string;
  readonly args: readonly string[];
}

/** The command of the system that opens an address in the default browser. */
export function openCommand(platform: NodeJS.Platform, url: string): OpenCommand {
  switch (platform) {
    case 'win32':
      // `start` takes its first quoted argument for the title of a window; Node writes the empty one as `""`.
      return { command: 'cmd.exe', args: ['/d', '/c', 'start', '', url] };
    case 'darwin':
      return { command: 'open', args: [url] };
    default:
      return { command: 'xdg-open', args: [url] };
  }
}

/** Starts the command and does not wait for it. `onFailure` is called at most once; nothing is thrown. */
export function runOpener({ command, args }: OpenCommand, onFailure: () => void): void {
  let failed = false;
  const fail = (): void => {
    if (failed) return;
    failed = true;
    onFailure();
  };
  try {
    const child = spawn(command, args, {
      stdio: 'ignore',
      windowsHide: true,
      // `xdg-open` may run as long as the browser, and Ctrl+C in the game must not close the browser with it.
      detached: process.platform !== 'win32',
    });
    child.on('error', fail);
    child.on('exit', (code) => {
      if (code !== 0) fail();
    });
    child.unref();
  } catch {
    fail();
  }
}

/** Opens the address on this laptop, or tells the host in one line that they have to do it. */
export function openBrowser(
  url: string,
  warn: (line: string) => void,
  command: OpenCommand = openCommand(process.platform, url),
): void {
  runOpener(command, () => {
    warn(`The browser could not be opened. Open ${url} on this laptop yourself.`);
  });
}
