import { afterEach, describe, expect, it } from 'vitest';
import { acquireBodyScrollLock } from '@/utils/scroll';

describe('acquireBodyScrollLock', () => {
  const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  const originalClientWidth = Object.getOwnPropertyDescriptor(
    document.documentElement,
    'clientWidth',
  );

  afterEach(() => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    if (originalInnerWidth) {
      Object.defineProperty(window, 'innerWidth', originalInnerWidth);
    }
    if (originalClientWidth) {
      Object.defineProperty(document.documentElement, 'clientWidth', originalClientWidth);
    }
  });

  it('locks html/body overflow and restores original inline styles on release', () => {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'scroll';
    document.body.style.paddingRight = '8px';

    const release = acquireBodyScrollLock();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    // Calling release multiple times is idempotent
    release();
    release();

    expect(document.documentElement.style.overflow).toBe('auto');
    expect(document.body.style.overflow).toBe('scroll');
    expect(document.body.style.paddingRight).toBe('8px');
  });

  it('reference-counts nested scroll locks before restoring styles', () => {
    const releaseFirst = acquireBodyScrollLock();
    const releaseSecond = acquireBodyScrollLock();

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    releaseFirst();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    releaseSecond();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('compensates classic scrollbar width via body paddingRight and restores it on release', () => {
    document.body.style.paddingRight = '4px';
    Object.defineProperty(window, 'innerWidth', {
      value: 1024,
      configurable: true,
    });
    Object.defineProperty(document.documentElement, 'clientWidth', {
      value: 1009,
      configurable: true,
    });

    const release = acquireBodyScrollLock();
    expect(document.body.style.paddingRight).toBe('19px');

    release();
    expect(document.body.style.paddingRight).toBe('4px');
  });
});
