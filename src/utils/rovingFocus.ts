/** 將模板 ref 寫入固定位置的 button 陣列 */
export function setButtonRef(
  target: Array<HTMLButtonElement | null>,
  index: number,
  el: unknown,
): void {
  target[index] = el instanceof HTMLButtonElement ? el : null;
}

/** 將模板 ref 寫入或移除 Map 中的 HTMLElement */
export function setMapElRef<K>(map: Map<K, HTMLElement>, key: K, el: unknown): void {
  if (el instanceof HTMLElement) {
    map.set(key, el);
  } else {
    map.delete(key);
  }
}

/** 解析 radiogroup / tablist 鍵盤方向鍵、Home、End 下一個索引 */
export function resolveRovingIndex(
  event: KeyboardEvent,
  currentIndex: number,
  count: number,
  options?: { vertical?: boolean; homeEnd?: boolean },
): number | null {
  if (count <= 0) {
    return null;
  }
  const vertical = options?.vertical ?? true;
  const homeEnd = options?.homeEnd ?? true;

  if (event.key === 'ArrowRight' || (vertical && event.key === 'ArrowDown')) {
    return (currentIndex + 1) % count;
  }
  if (event.key === 'ArrowLeft' || (vertical && event.key === 'ArrowUp')) {
    return (currentIndex - 1 + count) % count;
  }
  if (homeEnd && event.key === 'Home') {
    return 0;
  }
  if (homeEnd && event.key === 'End') {
    return count - 1;
  }
  return null;
}
