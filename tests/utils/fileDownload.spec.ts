import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadTextFile } from '@/utils/fileDownload';

describe('fileDownload utils', () => {
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalCreateObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'createObjectURL');
    }
    if (originalRevokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
    } else {
      Reflect.deleteProperty(URL, 'revokeObjectURL');
    }
    document.body.innerHTML = '';
  });

  it('creates a Blob with the given mimeType, triggers anchor download, cleans up DOM, and revokes URL', async () => {
    vi.useFakeTimers();

    let capturedBlob: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:http://localhost/test-tokens';
    });
    const revokeObjectURL = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectURL,
      configurable: true,
    });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function onAnchorClick(this: HTMLAnchorElement) {
        expect(this.getAttribute('download')).toBe('tokens.json');
        expect(this.getAttribute('href')).toBe('blob:http://localhost/test-tokens');
        expect(document.body.contains(this)).toBe(true);
      });

    const succeeded = downloadTextFile({
      content: '{"hello":"world"}',
      filename: 'tokens.json',
      mimeType: 'application/json;charset=utf-8',
    });

    expect(succeeded).toBe(true);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(capturedBlob).not.toBeNull();
    expect(capturedBlob!.type).toContain('application/json');
    expect(await capturedBlob!.text()).toBe('{"hello":"world"}');
    expect(document.querySelectorAll('a')).toHaveLength(0);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/test-tokens');
  });

  it('defaults mimeType to text/plain;charset=utf-8 when omitted', () => {
    let capturedBlob: Blob | null = null;
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return 'blob:http://localhost/plain';
      }),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const succeeded = downloadTextFile({
      content: 'hello',
      filename: 'notes.txt',
    });

    expect(succeeded).toBe(true);
    expect(capturedBlob!.type).toContain('text/plain');
  });

  it('returns false without creating an object URL when filename is blank', () => {
    const createObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectURL,
      configurable: true,
    });

    expect(downloadTextFile({ content: 'x', filename: '   ' })).toBe(false);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('returns false when URL.createObjectURL is unavailable or throws', () => {
    Object.defineProperty(URL, 'createObjectURL', {
      value: undefined,
      configurable: true,
    });
    expect(downloadTextFile({ content: 'x', filename: 'tokens.css' })).toBe(false);

    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => {
        throw new Error('Blob failed');
      }),
      configurable: true,
    });
    expect(downloadTextFile({ content: 'x', filename: 'tokens.css' })).toBe(false);
  });
});
