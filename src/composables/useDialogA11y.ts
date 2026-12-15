import { nextTick, onBeforeUnmount, watch } from 'vue';
import { resolveElement } from '@/utils/motion';
import { acquireBodyScrollLock } from '@/utils/scroll';

const FOCUSABLE_SELECTOR = [
  'button:not([disabled]):not([tabindex="-1"])',
  '[href]:not([tabindex="-1"])',
  'input:not([disabled]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export interface UseDialogA11yOptions {
  open: () => boolean;
  onCloseRequest: () => void;
  containerEl?: () => unknown;
  returnFocusEl?: () => HTMLElement | null | undefined;
  trapFocus?: boolean;
  lockScroll?: boolean;
  disableEscape?: () => boolean;
  restoreFocusOnNextTick?: boolean;
  onExtraKeydown?: (event: KeyboardEvent) => void;
  onOpen?: () => void | Promise<void>;
  onClose?: () => void;
}

/** 統一管理彈窗／抽屜／導覽遮罩的 Esc 關閉、Tab 焦點陷阱、背景捲動鎖定與焦點還原 */
export function useDialogA11y(options: UseDialogA11yOptions): void {
  const trapFocus = options.trapFocus ?? true;
  const lockScroll = options.lockScroll ?? true;

  let previousFocused: HTMLElement | null = null;
  let releaseScrollLock: (() => void) | null = null;
  let isKeydownBound = false;

  function getFocusableElements(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.tabIndex >= 0,
    );
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (!options.disableEscape?.()) {
        event.preventDefault();
        options.onCloseRequest();
      }
      return;
    }

    options.onExtraKeydown?.(event);
    if (event.defaultPrevented || !trapFocus || event.key !== 'Tab') {
      return;
    }

    const container = resolveElement(options.containerEl?.());
    if (!container) {
      return;
    }
    const focusables = getFocusableElements(container);
    if (focusables.length === 0) {
      return;
    }

    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const isInside = active !== null && container.contains(active);

    if (event.shiftKey) {
      if (!isInside || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (!isInside || active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function bindKeydown(): void {
    if (!isKeydownBound) {
      window.addEventListener('keydown', handleWindowKeydown);
      isKeydownBound = true;
    }
  }

  function unbindKeydown(): void {
    if (isKeydownBound) {
      window.removeEventListener('keydown', handleWindowKeydown);
      isKeydownBound = false;
    }
  }

  function releaseBodyLock(): void {
    if (releaseScrollLock) {
      releaseScrollLock();
      releaseScrollLock = null;
    }
  }

  watch(
    options.open,
    async (isOpen, wasOpen) => {
      if (isOpen) {
        previousFocused =
          options.returnFocusEl?.() ??
          (document.activeElement instanceof HTMLElement ? document.activeElement : null);
        bindKeydown();
        if (lockScroll && !releaseScrollLock) {
          releaseScrollLock = acquireBodyScrollLock();
        }
        await options.onOpen?.();
      } else if (wasOpen) {
        unbindKeydown();
        releaseBodyLock();
        options.onClose?.();
        const target = options.returnFocusEl?.() ?? previousFocused;
        previousFocused = null;
        if (options.restoreFocusOnNextTick) {
          await nextTick();
          if (!options.open() && target?.isConnected) {
            target.focus({ preventScroll: true });
          }
        } else if (target?.isConnected) {
          target.focus({ preventScroll: true });
        }
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    unbindKeydown();
    releaseBodyLock();
    options.onClose?.();
    previousFocused = null;
  });
}
