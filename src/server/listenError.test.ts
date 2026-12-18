import { describe, expect, it } from 'vitest';
import { describeListenError } from './listenError';

function errnoError(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(code), { code });
}

describe('describeListenError', () => {
  it('names the busy port and suggests PORT', () => {
    const text = describeListenError(errnoError('EADDRINUSE'), 3000);
    expect(text).toContain('3000');
    expect(text).toContain('PORT=');
  });

  it('explains a permission error', () => {
    expect(describeListenError(errnoError('EACCES'), 80)).toContain('80');
  });

  it('passes other errors through', () => {
    expect(describeListenError(errnoError('EOTHER'), 3000)).toContain('EOTHER');
  });
});
