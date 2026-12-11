/** 檢查使用者是否偏好減少動態效果 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 在指定的捲動容器內將目標元素捲動至可見頂緣，不牽動外層視窗捲軸。
 * 若環境未提供有效 `scrollTo`（例如單元測試 DOM）則直接設定 `scrollTop`。
 */
export function scrollElementInsideContainer(
  container: HTMLElement,
  target: HTMLElement,
  offsetPx = 12,
): number {
  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const nextTop = Math.max(
    0,
    Math.round(container.scrollTop + (targetRect.top - containerRect.top) - offsetPx),
  );

  if (typeof container.scrollTo === 'function') {
    container.scrollTo({
      top: nextTop,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  } else {
    container.scrollTop = nextTop;
  }

  return nextTop;
}
