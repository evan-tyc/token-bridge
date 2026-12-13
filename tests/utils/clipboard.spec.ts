import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '@/utils/clipboard';

describe('clipboard utils', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    if (originalExecCommand) {
      Object.defineProperty(document, 'execCommand', originalExecCommand);
    } else {
      Reflect.deleteProperty(document, 'execCommand');
    }
    document.body.innerHTML = '';
  });

  it('copies text via navigator.clipboard.writeText when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const result = await copyTextToClipboard(':root { --color-primary: #1D4ED8; }');

    expect(result).toBe(true);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(':root { --color-primary: #1D4ED8; }');
  });

  it('falls back to document.execCommand("copy"), cleans up textarea, and restores focus when clipboard rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    });

    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const result = await copyTextToClipboard('https://example.com/?t=v1.demo');

    expect(result).toBe(true);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
    expect(document.activeElement).toBe(trigger);
  });

  it('falls back directly to document.execCommand("copy") when navigator.clipboard is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      value: execCommand,
      configurable: true,
    });

    const result = await copyTextToClipboard('fallback text');

    expect(result).toBe(true);
    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
  });

  it('returns false and cleans up textarea when both clipboard API and execCommand fail', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn().mockReturnValue(false),
      configurable: true,
    });

    const result = await copyTextToClipboard('cannot copy');

    expect(result).toBe(false);
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
  });

  it('returns false when execCommand throws an exception', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(document, 'execCommand', {
      value: vi.fn(() => {
        throw new Error('execCommand error');
      }),
      configurable: true,
    });

    const result = await copyTextToClipboard('throw test');

    expect(result).toBe(false);
    expect(document.querySelectorAll('textarea')).toHaveLength(0);
  });
});
