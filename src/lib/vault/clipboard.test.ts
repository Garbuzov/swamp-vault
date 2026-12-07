import { afterEach, describe, expect, it, vi } from 'vitest';
import { copySecret } from './clipboard';

function stubClipboard() {
  let value = '';
  const writeText = vi.fn((next: string) => {
    value = next;
    return Promise.resolve();
  });
  const readText = vi.fn(() => Promise.resolve(value));
  vi.stubGlobal('navigator', { clipboard: { writeText, readText } });
  return {
    writeText,
    readText,
    current: () => value,
    set: (next: string) => {
      value = next;
    },
  };
}

describe('copySecret', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes the secret immediately', async () => {
    const clipboard = stubClipboard();
    await copySecret('s3cret', 1000);
    expect(clipboard.writeText).toHaveBeenCalledWith('s3cret');
  });

  it('wipes the clipboard after the timeout when it still holds the secret', async () => {
    vi.useFakeTimers();
    const clipboard = stubClipboard();
    await copySecret('s3cret', 1000);

    expect(clipboard.current()).toBe('s3cret');
    await vi.advanceTimersByTimeAsync(1000);
    expect(clipboard.current()).toBe('');
  });

  it('leaves the clipboard alone when the user copied something else', async () => {
    vi.useFakeTimers();
    const clipboard = stubClipboard();
    await copySecret('s3cret', 1000);

    clipboard.set('something the user copied later');
    await vi.advanceTimersByTimeAsync(1000);
    expect(clipboard.current()).toBe('something the user copied later');
  });

  it('does not schedule a wipe when the delay is zero', async () => {
    vi.useFakeTimers();
    const clipboard = stubClipboard();
    await copySecret('s3cret', 0);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(clipboard.current()).toBe('s3cret');
  });

  it('ignores a clipboard read that the browser denies', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText,
        // readText is chained with .then(), so it has to hand back a promise.
        readText: vi.fn(() => Promise.reject(new Error('denied'))),
      },
    });

    await copySecret('s3cret', 1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});
