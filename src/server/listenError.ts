/** A readable explanation for the host when the server cannot listen. */
export function describeListenError(err: NodeJS.ErrnoException, port: number): string {
  switch (err.code) {
    case 'EADDRINUSE':
      return `Port ${port} is already in use (is the game already running?). Close the other program or start with PORT=<another port>.`;
    case 'EACCES':
      return `No permission to use port ${port}. Start with PORT=<a port above 1024>.`;
    default:
      return `Cannot start the server on port ${port}: ${err.code ?? ''} ${err.message}`.trim();
  }
}
