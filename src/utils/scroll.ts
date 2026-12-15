/** 檢查使用者是否偏好減少動態效果 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let activeBodyScrollLocks = 0;
let previousBodyOverflow = '';
let previousHtmlOverflow = '';
let previousBodyPaddingRight = '';

/**
 * 以引用計數鎖定文件底層捲動，並在有經典捲軸時補償右側內距避免版面跳動。
 * 回傳具冪等性的釋放函式；可安全多次或巢狀呼叫。
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined' || !document.body || !document.documentElement) {
    return () => {};
  }

  if (activeBodyScrollLocks === 0) {
    const bodyStyle = document.body.style;
    const htmlStyle = document.documentElement.style;
    previousBodyOverflow = bodyStyle.overflow;
    previousHtmlOverflow = htmlStyle.overflow;
    previousBodyPaddingRight = bodyStyle.paddingRight;

    const scrollbarWidth =
      typeof window !== 'undefined' ? window.innerWidth - document.documentElement.clientWidth : 0;
    const computedPaddingRight =
      scrollbarWidth > 0 &&
      typeof window !== 'undefined' &&
      typeof window.getComputedStyle === 'function'
        ? Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
        : 0;

    htmlStyle.overflow = 'hidden';
    bodyStyle.overflow = 'hidden';

    if (scrollbarWidth > 0) {
      bodyStyle.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
    }
  }

  activeBodyScrollLocks += 1;
  let released = false;

  return () => {
    if (released) {
      return;
    }
    released = true;
    activeBodyScrollLocks = Math.max(0, activeBodyScrollLocks - 1);
    if (
      activeBodyScrollLocks === 0 &&
      typeof document !== 'undefined' &&
      document.body &&
      document.documentElement
    ) {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.paddingRight = previousBodyPaddingRight;
    }
  };
}

/**
 * 在指定的捲動容器內將目標元素捲動至可見頂緣，不牽動外層視窗捲軸。
 * 若環境未提供有效 `scrollTo`（例如單元測試 DOM）則直接設定 `scrollTop`。
 */
export function scrollElementInsideContainer(
  container: HTMLElement,
  target: HTMLElement,
  offsetPx = 12,
  options?: { instant?: boolean },
): number {
  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextTop = Math.max(
    0,
    Math.round(container.scrollTop + (targetRect.top - containerRect.top) - offsetPx),
  );

  if (typeof container.scrollTo === 'function') {
    const behavior = options?.instant || prefersReducedMotion() ? 'auto' : 'smooth';
    container.scrollTo({
      top: nextTop,
      behavior,
    });
  } else {
    container.scrollTop = nextTop;
  }

  return nextTop;
}
