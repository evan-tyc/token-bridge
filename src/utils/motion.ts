import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { prefersReducedMotion } from '@/utils/scroll';

gsap.registerPlugin(Flip);

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.9,
};

export const SPRING_BOUNCY = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 22,
  mass: 0.85,
};

export const SPRING_DRAWER = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 32,
  mass: 0.9,
};

export const SPRING_LAYOUT = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.9,
};

export interface PulseAnimationOptions {
  fromScale?: number;
  duration?: number;
  ease?: string;
}

/** 是否允許播放互動動效（即時依循系統 prefers-reduced-motion 偏好） */
export function shouldAnimate(): boolean {
  return !prefersReducedMotion();
}

/** 從原生元素或 Vue 元件實例解析出底層 HTMLElement */
export function resolveElement(target: unknown): HTMLElement | null {
  if (target instanceof HTMLElement) {
    return target;
  }
  if (target && typeof target === 'object' && '$el' in target) {
    const el = (target as { $el?: unknown }).$el;
    return el instanceof HTMLElement ? el : null;
  }
  return null;
}

/** 停止指定 DOM 元素或目標上進行中的 GSAP Tween */
export function killTweens(target: gsap.TweenTarget): void {
  gsap.killTweensOf(target);
}

/** 清除元素的內聯動畫屬性，避免殘留 transform 建立非預期層疊上下文 */
export function clearMotionProps(target: gsap.TweenTarget, props = 'transform,opacity'): void {
  gsap.set(target, { clearProps: props });
}

function hasValidFlipTargets(targets: gsap.DOMTarget): boolean {
  if (typeof document === 'undefined' || !targets) {
    return false;
  }
  const list = gsap.utils.toArray<Element>(targets);
  return list.length > 0;
}

/** 在狀態變更前捕捉 Flip 幾何快照；reduced-motion 或無有效節點時回傳 null */
export function captureFlipState(
  targets: gsap.DOMTarget,
  vars?: Flip.FlipStateVars,
): Flip.FlipState | null {
  if (!shouldAnimate() || !hasValidFlipTargets(targets)) {
    return null;
  }
  return Flip.getState(targets, vars);
}

/** 自先前快照播放 Flip 轉場；若無快照或處於 reduced-motion 則略過 */
export function playFlipFrom(
  state: Flip.FlipState | null,
  vars?: Flip.FromToVars,
): gsap.core.Timeline | null {
  if (!state || !shouldAnimate()) {
    return null;
  }
  return Flip.from(state, {
    duration: 0.34,
    ease: 'power3.out',
    prune: true,
    ...vars,
  });
}

export interface DeviceMorphParams {
  frameEl: HTMLElement;
  cardEls: HTMLElement[];
  accentEls: HTMLElement[];
  fromWidth: number;
  toWidth: number;
  fromRadius: number;
  toRadius: number;
  fromBorder: number;
  toBorder: number;
  toMobile: boolean;
  onComplete?: () => void;
}

/** 桌機寬幅 ↔ 手機 375px 實體裝置機身變形器（平滑寬度／圓角／邊框＋卡片錯峰落位） */
export function animateDeviceChassisMorph(params: DeviceMorphParams): gsap.core.Timeline | null {
  if (!shouldAnimate()) {
    params.onComplete?.();
    return null;
  }
  const { frameEl, cardEls, accentEls } = params;
  gsap.killTweensOf([frameEl, ...cardEls, ...accentEls]);

  const tl = gsap.timeline({
    onComplete: params.onComplete,
  });

  tl.set(frameEl, { maxWidth: `${Math.max(params.fromWidth, params.toWidth)}px` }, 0);
  tl.fromTo(
    frameEl,
    {
      width: params.fromWidth,
      borderRadius: params.fromRadius,
      borderWidth: params.fromBorder,
    },
    {
      width: params.toWidth,
      borderRadius: params.toRadius,
      borderWidth: params.toBorder,
      duration: 0.44,
      ease: 'expo.out',
      clearProps: 'width,maxWidth,borderRadius,borderWidth',
    },
    0,
  );

  if (cardEls.length > 0) {
    tl.fromTo(
      cardEls,
      { opacity: 0.18, y: 18, scale: 0.97 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.36,
        stagger: 0.045,
        ease: 'power3.out',
        immediateRender: true,
        clearProps: 'transform,opacity',
      },
      0.06,
    );
  }

  if (params.toMobile && accentEls.length > 0) {
    tl.fromTo(
      accentEls,
      { opacity: 0, scaleX: 0.35 },
      {
        opacity: 1,
        scaleX: 1,
        duration: 0.28,
        ease: 'back.out(1.8)',
        immediateRender: true,
        clearProps: 'transform,opacity',
      },
      0.14,
    );
  }

  return tl;
}

/** 播放對比度數值滾動補間；reduced-motion 時直接同步至目標值 */
export function animateContrastNumber(
  from: number,
  to: number,
  onUpdate: (value: number) => void,
  onComplete?: () => void,
): gsap.core.Tween | null {
  if (!shouldAnimate()) {
    onUpdate(to);
    onComplete?.();
    return null;
  }

  const proxy = { value: from };
  return gsap.to(proxy, {
    value: to,
    duration: 0.55,
    ease: 'power3.out',
    onUpdate: () => {
      onUpdate(proxy.value);
    },
    onComplete,
  });
}

/** 為通過門檻或互動回饋元素播放縮放脈衝 */
export function animatePulse(
  el: HTMLElement | null,
  options?: PulseAnimationOptions,
): gsap.core.Tween | null {
  if (!el || !shouldAnimate()) {
    return null;
  }
  gsap.killTweensOf(el);
  return gsap.fromTo(
    el,
    { scale: options?.fromScale ?? 0.85 },
    {
      scale: 1,
      duration: options?.duration ?? 0.36,
      ease: options?.ease ?? 'back.out(2.5)',
      clearProps: 'transform',
    },
  );
}

/** WCAG 列通過門檻時播放由左至右的翠綠光學掃描條 */
export function animateWcagRowSweep(rowEl: HTMLElement | null): gsap.core.Tween | null {
  if (!rowEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  rowEl.querySelectorAll('[data-motion-temp="wcag-sweep"]').forEach((node) => node.remove());

  const bar = document.createElement('span');
  bar.setAttribute('data-motion-temp', 'wcag-sweep');
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText =
    'position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent 0%,rgba(16,185,129,0.28) 50%,transparent 100%);will-change:transform;';
  rowEl.appendChild(bar);

  return gsap.fromTo(
    bar,
    { xPercent: -110 },
    {
      xPercent: 130,
      duration: 0.55,
      ease: 'power2.out',
      onComplete: () => {
        bar.remove();
      },
    },
  );
}

/** 紅綠燈圓點由紅轉綠時放射一圈擴散脈衝環 */
export function animateDotRipple(dotWrapperEl: HTMLElement | null): gsap.core.Tween | null {
  if (!dotWrapperEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  dotWrapperEl.querySelectorAll('[data-motion-temp="dot-ripple"]').forEach((node) => node.remove());

  const ring = document.createElement('span');
  ring.setAttribute('data-motion-temp', 'dot-ripple');
  ring.setAttribute('aria-hidden', 'true');
  ring.style.cssText =
    'position:absolute;inset:0;border-radius:9999px;border:2px solid #10b981;pointer-events:none;will-change:transform,opacity;';
  dotWrapperEl.appendChild(ring);

  return gsap.fromTo(
    ring,
    { scale: 1, opacity: 0.9 },
    {
      scale: 3.4,
      opacity: 0,
      duration: 0.55,
      ease: 'power2.out',
      onComplete: () => {
        ring.remove();
      },
    },
  );
}

/** 左欄異動色格的明顯脈衝＋對角掃光回饋 */
export function animateSwatchFlash(
  cardEl: HTMLElement | null,
  swatchEl?: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!cardEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  gsap.killTweensOf(cardEl);
  if (swatchEl) {
    gsap.killTweensOf(swatchEl);
  }
  cardEl.querySelectorAll('[data-motion-temp="swatch-flash"]').forEach((node) => node.remove());

  const shimmer = document.createElement('span');
  shimmer.setAttribute('data-motion-temp', 'swatch-flash');
  shimmer.setAttribute('aria-hidden', 'true');
  shimmer.style.cssText =
    'position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 20%,rgba(242,125,22,0.22) 50%,transparent 80%);will-change:transform;';
  cardEl.appendChild(shimmer);

  const tl = gsap.timeline({
    onComplete: () => {
      shimmer.remove();
    },
  });

  tl.fromTo(cardEl, { scale: 1 }, { scale: 1.045, duration: 0.14, ease: 'power2.out' }, 0)
    .to(cardEl, { scale: 1, duration: 0.26, ease: 'back.out(2)', clearProps: 'transform' }, 0.14)
    .fromTo(shimmer, { xPercent: -120 }, { xPercent: 140, duration: 0.45, ease: 'power2.out' }, 0);

  if (swatchEl) {
    tl.fromTo(swatchEl, { scale: 0.78 }, { scale: 1.14, duration: 0.16, ease: 'power2.out' }, 0).to(
      swatchEl,
      { scale: 1, duration: 0.24, ease: 'back.out(2.2)', clearProps: 'transform' },
      0.16,
    );
  }

  return tl;
}

/** 愛心點讚／取消時的擠壓彈性與輕縮放回饋 */
export function animateHeartToggle(
  iconEl: HTMLElement | null,
  liked: boolean,
): gsap.core.Timeline | gsap.core.Tween | null {
  if (!iconEl || !shouldAnimate()) {
    return null;
  }
  gsap.killTweensOf(iconEl);

  if (liked) {
    const tl = gsap.timeline();
    tl.fromTo(
      iconEl,
      { scale: 0.6, rotate: -14 },
      { scale: 1.38, rotate: 8, duration: 0.16, ease: 'back.out(2.6)' },
    ).to(iconEl, {
      scale: 1,
      rotate: 0,
      duration: 0.24,
      ease: 'power2.out',
      clearProps: 'transform',
    });
    return tl;
  }

  return gsap.fromTo(
    iconEl,
    { scale: 1 },
    {
      scale: 0.82,
      duration: 0.11,
      yoyo: true,
      repeat: 1,
      ease: 'power2.inOut',
      clearProps: 'transform',
    },
  );
}

/** 從愛心按鈕中心炸開 8 顆幾何粒子（圈點＋菱形） */
export function spawnHeartParticles(originEl: HTMLElement | null): gsap.core.Timeline | null {
  if (!originEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  originEl
    .querySelectorAll('[data-motion-temp="heart-particles"]')
    .forEach((node) => node.remove());

  const container = document.createElement('span');
  container.setAttribute('data-motion-temp', 'heart-particles');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText =
    'position:absolute;left:50%;top:50%;width:0;height:0;overflow:visible;pointer-events:none;z-index:20;';

  const colors = ['#EF4444', '#F27D16', '#FCA5A5', '#FB7185'];
  const tl = gsap.timeline({
    onComplete: () => {
      container.remove();
    },
  });

  const count = 8;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.1 : -0.1);
    const radius = 18 + (i % 2) * 7;
    const tx = Math.cos(angle) * radius;
    const ty = Math.sin(angle) * radius;
    const color = colors[i % colors.length]!;
    const isCircle = i % 2 === 0;

    const particle = document.createElement('span');
    particle.style.cssText = `position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;background:${color};border-radius:${isCircle ? '9999px' : '0'};pointer-events:none;will-change:transform,opacity;`;
    container.appendChild(particle);

    tl.fromTo(
      particle,
      { x: 0, y: 0, scale: 1, opacity: 1, rotation: isCircle ? 0 : 45 },
      {
        x: tx,
        y: ty,
        scale: 0,
        opacity: 0,
        rotation: isCircle ? 0 : 135,
        duration: 0.46,
        ease: 'power3.out',
      },
      0,
    );
  }

  originEl.appendChild(container);
  return tl;
}

/** 彈窗開啟時內部主要區塊依序微錯峰浮現 */
export function animateModalContentStagger(
  containerEl: HTMLElement | null,
): gsap.core.Tween | null {
  if (!containerEl || !shouldAnimate()) {
    return null;
  }
  const items = Array.from(containerEl.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
  if (items.length === 0) {
    return null;
  }
  gsap.killTweensOf(items);
  return gsap.fromTo(
    items,
    { opacity: 0, y: 14 },
    {
      opacity: 1,
      y: 0,
      duration: 0.28,
      stagger: 0.045,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  );
}

/** 驅動 Toast 底部倒數進度條（scaleX: 1 -> 0） */
export function animateCountdownBar(
  barEl: HTMLElement | null,
  durationMs: number,
): gsap.core.Tween | null {
  if (!barEl || durationMs <= 0) {
    return null;
  }
  gsap.killTweensOf(barEl);
  if (!shouldAnimate()) {
    return null;
  }
  return gsap.fromTo(
    barEl,
    { scaleX: 1, transformOrigin: 'left center' },
    { scaleX: 0, duration: durationMs / 1000, ease: 'none' },
  );
}

/** 遮罩＋對話框阻尼進場 Hook（供 Vue Transition :css="false"，如導覽遮罩） */
export function enterModal(el: Element, done: () => void): void {
  if (!shouldAnimate() || !(el instanceof HTMLElement)) {
    done();
    return;
  }
  const dialog = el.querySelector<HTMLElement>('[role="dialog"]');
  gsap.killTweensOf(dialog ? [el, dialog] : el);

  const tl = gsap.timeline({ onComplete: done });
  tl.fromTo(
    el,
    { opacity: 0 },
    { opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'opacity' },
    0,
  );
  if (dialog) {
    tl.fromTo(
      dialog,
      { opacity: 0, y: 12, scale: 0.98 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.24,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
      0,
    );
  }
}

/** 遮罩＋對話框阻尼退場 Hook（供 Vue Transition :css="false"，如導覽遮罩） */
export function leaveModal(el: Element, done: () => void): void {
  if (!shouldAnimate() || !(el instanceof HTMLElement)) {
    done();
    return;
  }
  const dialog = el.querySelector<HTMLElement>('[role="dialog"]');
  gsap.killTweensOf(dialog ? [el, dialog] : el);

  const tl = gsap.timeline({ onComplete: done });
  if (dialog) {
    tl.to(dialog, { opacity: 0, y: 8, scale: 0.985, duration: 0.16, ease: 'power2.in' }, 0);
  }
  tl.to(el, { opacity: 0, duration: 0.16, ease: 'power2.in' }, 0);
}

/** 桌機聚光燈幾何／定位補間 */
export function animateRectTo(
  target: Record<string, number>,
  to: Record<string, number>,
  options?: { duration?: number; ease?: string; onUpdate?: () => void; onComplete?: () => void },
): gsap.core.Tween | null {
  if (!shouldAnimate()) {
    Object.assign(target, to);
    options?.onUpdate?.();
    options?.onComplete?.();
    return null;
  }
  gsap.killTweensOf(target);
  return gsap.to(target, {
    ...to,
    duration: options?.duration ?? 0.32,
    ease: options?.ease ?? 'power3.out',
    onUpdate: options?.onUpdate,
    onComplete: options?.onComplete,
  });
}
