import { parseServerMessage, type PhoneMessage, type ServerMessage } from '../../shared/protocol';
import { backoffDelay } from './backoff';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

// Method-style signature: handler parameters are checked bivariantly, so both the browser WebSocket and
// the `ws` WebSocket (used in integration tests) fit, each with its own event types.
type Handler<E> = { handle(event: E): void }['handle'];

/** The part of the browser WebSocket the connection uses; tests pass a fake. */
export interface SocketLike {
  readonly readyState: number;
  onopen: Handler<unknown> | null;
  onclose: Handler<unknown> | null;
  onmessage: Handler<{ data: unknown }> | null;
  send(data: string): void;
  close(): void;
}

export interface ConnectionOptions {
  url: string;
  createSocket: (url: string) => SocketLike;
  onStatus: (status: ConnectionStatus) => void;
  onMessage: (msg: ServerMessage) => void;
}

export interface Connection {
  /** False when not connected; the message is dropped. */
  send(msg: PhoneMessage): boolean;
  /** The network is gone: gives the socket up at once, without waiting for its end, and keeps trying. */
  drop(): void;
  /** The socket may be dead: replaces it with a new one at once. */
  renew(): void;
  close(): void;
}

const OPEN = 1;

/** A WebSocket that reconnects forever with backoff. Status stays `disconnected` while retrying. */
export function createConnection(options: ConnectionOptions): Connection {
  let socket: SocketLike;
  let attempt = 0;
  let status: ConnectionStatus | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const setStatus = (next: ConnectionStatus): void => {
    if (next === status) return;
    status = next;
    options.onStatus(next);
  };

  const open = (): void => {
    socket = options.createSocket(options.url);
    socket.onopen = () => {
      attempt = 0;
      setStatus('connected');
    };
    socket.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      const parsed = parseServerMessage(event.data);
      if (parsed.ok) options.onMessage(parsed.msg);
    };
    socket.onclose = () => {
      if (closed) return;
      setStatus('disconnected');
      retryLater();
    };
  };

  const retryLater = (): void => {
    retryTimer = setTimeout(open, backoffDelay(attempt));
    attempt++;
  };

  /** Nothing that still comes from the old socket matters. */
  const abandonSocket = (): void => {
    clearTimeout(retryTimer);
    socket.onopen = null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.close();
    attempt = 0;
    setStatus('disconnected');
  };

  setStatus('connecting');
  open();

  return {
    send(msg) {
      if (socket.readyState !== OPEN) return false;
      socket.send(JSON.stringify(msg));
      return true;
    },
    drop() {
      if (closed) return;
      abandonSocket();
      retryLater();
    },
    renew() {
      if (closed) return;
      abandonSocket();
      open();
    },
    close() {
      closed = true;
      clearTimeout(retryTimer);
      socket.close();
    },
  };
}
