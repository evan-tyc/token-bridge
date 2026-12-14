import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { prefersReducedMotion } from '@/utils/scroll';

gsap.registerPlugin(Flip);

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 22,
  mass: 0.85,
};

export const SPRING_BOUNCY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 16,
  mass: 0.8,
};

export const SPRING_DRAWER = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 23,
  mass: 0.9,
};

export const SPRING_LAYOUT = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 21,
  mass: 0.95,
};

export const SPRING_SEGMENT = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 26,
  mass: 0.8,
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

/** 桌機寬幅 ↔ 手機 375px 實體裝置機身變形器（平滑寬度／圓角／邊框＋微壓縮彈回＋掃光＋3D 翻摺錯峰落位） */
export function animateDeviceChassisMorph(params: DeviceMorphParams): gsap.core.Timeline | null {
  if (!shouldAnimate()) {
    params.onComplete?.();
    return null;
  }
  const { frameEl, cardEls, accentEls } = params;
  gsap.killTweensOf([frameEl, ...cardEls, ...accentEls]);
  frameEl.querySelectorAll('[data-motion-temp="chassis-sheen"]').forEach((node) => node.remove());

  let sheen: HTMLSpanElement | null = null;
  if (typeof document !== 'undefined') {
    sheen = document.createElement('span');
    sheen.setAttribute('data-motion-temp', 'chassis-sheen');
    sheen.setAttribute('aria-hidden', 'true');
    sheen.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:30;background:linear-gradient(110deg,transparent 25%,rgba(255,255,255,0.42) 50%,transparent 75%);will-change:transform;';
    frameEl.appendChild(sheen);
  }

  const tl = gsap.timeline({
    onComplete: () => {
      sheen?.remove();
      params.onComplete?.();
    },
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
      duration: 0.58,
      ease: 'back.out(1.25)',
      clearProps: 'width,maxWidth,borderRadius,borderWidth',
    },
    0,
  );

  tl.fromTo(
    frameEl,
    { scale: 0.965 },
    {
      scale: 1,
      duration: 0.54,
      ease: 'elastic.out(1, 0.72)',
      clearProps: 'transform',
    },
    0,
  );

  if (sheen) {
    tl.fromTo(
      sheen,
      { xPercent: -120 },
      { xPercent: 140, duration: 0.52, ease: 'power2.out' },
      0.04,
    );
  }

  if (cardEls.length > 0) {
    tl.fromTo(
      cardEls,
      {
        opacity: 0,
        y: 34,
        scale: 0.91,
        rotateX: params.toMobile ? 9 : -6,
        transformPerspective: 900,
      },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        rotateX: 0,
        duration: 0.52,
        stagger: 0.065,
        ease: 'back.out(1.6)',
        immediateRender: true,
        clearProps: 'transform,opacity',
      },
      0.05,
    );
  }

  if (params.toMobile && accentEls.length > 0) {
    tl.fromTo(
      accentEls,
      { opacity: 0, scaleX: 0.15, y: -6 },
      {
        opacity: 1,
        scaleX: 1,
        y: 0,
        duration: 0.42,
        ease: 'back.out(2.6)',
        immediateRender: true,
        clearProps: 'transform,opacity',
      },
      0.16,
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
    duration: 0.72,
    ease: 'expo.out',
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

/** WCAG 列通過門檻時播放雙層翠綠雷射掃描與輕微衝擊彈跳 */
export function animateWcagRowSweep(rowEl: HTMLElement | null): gsap.core.Timeline | null {
  if (!rowEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  gsap.killTweensOf(rowEl);
  rowEl.querySelectorAll('[data-motion-temp="wcag-sweep"]').forEach((node) => node.remove());

  const bar = document.createElement('span');
  bar.setAttribute('data-motion-temp', 'wcag-sweep');
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText =
    'position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent 0%,rgba(16,185,129,0.2) 32%,rgba(52,211,153,0.62) 50%,rgba(255,255,255,0.78) 55%,rgba(16,185,129,0.22) 68%,transparent 100%);will-change:transform;';
  rowEl.appendChild(bar);

  const tl = gsap.timeline({
    onComplete: () => {
      bar.remove();
    },
  });

  tl.fromTo(bar, { xPercent: -115 }, { xPercent: 135, duration: 0.68, ease: 'power2.out' }, 0)
    .fromTo(rowEl, { scale: 1 }, { scale: 1.028, duration: 0.16, ease: 'power2.out' }, 0)
    .to(rowEl, { scale: 1, duration: 0.32, ease: 'back.out(2.4)', clearProps: 'transform' }, 0.16);

  return tl;
}

/** 紅綠燈圓點由紅轉綠時放射雙圈錯開擴散脈衝環 */
export function animateDotRipple(dotWrapperEl: HTMLElement | null): gsap.core.Timeline | null {
  if (!dotWrapperEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  dotWrapperEl.querySelectorAll('[data-motion-temp="dot-ripple"]').forEach((node) => node.remove());

  const container = document.createElement('span');
  container.setAttribute('data-motion-temp', 'dot-ripple');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText = 'position:absolute;inset:0;pointer-events:none;';

  const ringOuter = document.createElement('span');
  ringOuter.style.cssText =
    'position:absolute;inset:0;border-radius:9999px;border:2px solid #10b981;pointer-events:none;will-change:transform,opacity;';
  const ringInner = document.createElement('span');
  ringInner.style.cssText =
    'position:absolute;inset:0;border-radius:9999px;border:2px solid #34d399;pointer-events:none;will-change:transform,opacity;';

  container.appendChild(ringOuter);
  container.appendChild(ringInner);
  dotWrapperEl.appendChild(container);

  const tl = gsap.timeline({
    onComplete: () => {
      container.remove();
    },
  });

  tl.fromTo(
    ringOuter,
    { scale: 1, opacity: 0.95 },
    { scale: 4.6, opacity: 0, duration: 0.68, ease: 'power2.out' },
    0,
  ).fromTo(
    ringInner,
    { scale: 1, opacity: 0.8 },
    { scale: 3.2, opacity: 0, duration: 0.58, ease: 'power2.out' },
    0.12,
  );

  return tl;
}

/** 徽章通過門檻時的蓋章落位彈跳 */
export function animateBadgeStamp(el: HTMLElement | null): gsap.core.Timeline | null {
  if (!el || !shouldAnimate()) {
    return null;
  }
  gsap.killTweensOf(el);
  const tl = gsap.timeline();
  tl.fromTo(
    el,
    { scale: 0.4, rotate: -12 },
    { scale: 1.15, rotate: 4, duration: 0.2, ease: 'back.out(2.6)' },
  ).to(el, {
    scale: 1,
    rotate: 0,
    duration: 0.28,
    ease: 'elastic.out(1, 0.55)',
    clearProps: 'transform',
  });
  return tl;
}

/** 左欄異動色格的高對比雙峰掃光與彈性脈衝回饋 */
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
    'position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 14%,rgba(242,125,22,0.34) 38%,rgba(255,255,255,0.6) 50%,rgba(242,125,22,0.28) 64%,transparent 86%);will-change:transform;';
  cardEl.appendChild(shimmer);

  const tl = gsap.timeline({
    onComplete: () => {
      shimmer.remove();
    },
  });

  tl.fromTo(cardEl, { scale: 1 }, { scale: 1.075, duration: 0.14, ease: 'power2.out' }, 0)
    .to(
      cardEl,
      { scale: 1, duration: 0.4, ease: 'elastic.out(1, 0.55)', clearProps: 'transform' },
      0.14,
    )
    .fromTo(shimmer, { xPercent: -130 }, { xPercent: 145, duration: 0.56, ease: 'power2.out' }, 0);

  if (swatchEl) {
    tl.fromTo(
      swatchEl,
      { scale: 0.65, rotate: -12 },
      { scale: 1.24, rotate: 6, duration: 0.18, ease: 'back.out(2.4)' },
      0,
    ).to(
      swatchEl,
      {
        scale: 1,
        rotate: 0,
        duration: 0.34,
        ease: 'elastic.out(1, 0.55)',
        clearProps: 'transform',
      },
      0.18,
    );
  }

  return tl;
}

/** 愛心點讚／取消時的 3 段果凍彈性與微旋轉回饋 */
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
      { scale: 0.45, rotate: -22 },
      { scale: 1.62, rotate: 14, duration: 0.16, ease: 'back.out(2.8)' },
    )
      .to(iconEl, { scale: 0.88, rotate: -6, duration: 0.12, ease: 'power2.inOut' })
      .to(iconEl, {
        scale: 1,
        rotate: 0,
        duration: 0.26,
        ease: 'elastic.out(1, 0.5)',
        clearProps: 'transform',
      });
    return tl;
  }

  return gsap.fromTo(
    iconEl,
    { scale: 0.72, rotate: -10 },
    {
      scale: 1,
      rotate: 0,
      duration: 0.24,
      ease: 'back.out(2)',
      clearProps: 'transform',
    },
  );
}

/** 從愛心按鈕中心炸開 12 顆幾何粒子（圓點／菱形／星芒條）與粉紅擴散波紋 */
export function spawnHeartParticles(originEl: HTMLElement | null): gsap.core.Timeline | null {
  if (!originEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  originEl
    .querySelectorAll('[data-motion-temp="heart-particles"], [data-motion-temp="heart-ring"]')
    .forEach((node) => node.remove());

  const ring = document.createElement('span');
  ring.setAttribute('data-motion-temp', 'heart-ring');
  ring.setAttribute('aria-hidden', 'true');
  ring.style.cssText =
    'position:absolute;inset:0;border-radius:9999px;border:2px solid #FB7185;pointer-events:none;z-index:19;will-change:transform,opacity;';

  const container = document.createElement('span');
  container.setAttribute('data-motion-temp', 'heart-particles');
  container.setAttribute('aria-hidden', 'true');
  container.style.cssText =
    'position:absolute;left:50%;top:50%;width:0;height:0;overflow:visible;pointer-events:none;z-index:20;';

  const colors = ['#EF4444', '#F27D16', '#FCA5A5', '#FB7185', '#F43F5E', '#FBBF24'];
  const tl = gsap.timeline({
    onComplete: () => {
      ring.remove();
      container.remove();
    },
  });

  tl.fromTo(
    ring,
    { scale: 0.6, opacity: 0.9 },
    { scale: 3.4, opacity: 0, duration: 0.48, ease: 'power2.out' },
    0,
  );

  const count = 12;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.08 : -0.08);
    const radius = 26 + (i % 3) * 9;
    const tx = Math.cos(angle) * radius;
    const ty = Math.sin(angle) * radius + 9;
    const color = colors[i % colors.length]!;
    const shapeKind = i % 3;

    const particle = document.createElement('span');
    if (shapeKind === 0) {
      particle.style.cssText = `position:absolute;left:-3px;top:-3px;width:6px;height:6px;background:${color};border-radius:9999px;pointer-events:none;will-change:transform,opacity;`;
    } else if (shapeKind === 1) {
      particle.style.cssText = `position:absolute;left:-3px;top:-3px;width:6px;height:6px;background:${color};border-radius:0;pointer-events:none;will-change:transform,opacity;`;
    } else {
      particle.style.cssText = `position:absolute;left:-1.5px;top:-4.5px;width:3px;height:9px;background:${color};border-radius:9999px;pointer-events:none;will-change:transform,opacity;`;
    }
    container.appendChild(particle);

    const startRot = shapeKind === 1 ? 45 : shapeKind === 2 ? (angle * 180) / Math.PI + 90 : 0;
    const endRot = startRot + (i % 2 === 0 ? 220 : -220);

    tl.fromTo(
      particle,
      { x: 0, y: 0, scale: 1.15, opacity: 1, rotation: startRot },
      {
        x: tx,
        y: ty,
        scale: 0,
        opacity: 0,
        rotation: endRot,
        duration: 0.62,
        ease: 'power3.out',
      },
      0,
    );
  }

  originEl.appendChild(ring);
  originEl.appendChild(container);
  return tl;
}

/** 唯一定案置頂卡片斜向光束掃過＋徽章與釘針蓋章彈跳（不改寫卡片本身 transform，避免與 Motion layout 衝突） */
export function animateBookmarkPinPromote(
  cardEl: HTMLElement | null,
  badgeEl: HTMLElement | null,
  pinIconEl?: HTMLElement | null,
): gsap.core.Timeline | null {
  if (!cardEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  if (badgeEl) {
    gsap.killTweensOf(badgeEl);
  }
  if (pinIconEl) {
    gsap.killTweensOf(pinIconEl);
  }
  cardEl.querySelectorAll('[data-motion-temp="pin-sweep"]').forEach((node) => node.remove());

  const sweepOverlay = document.createElement('span');
  sweepOverlay.setAttribute('data-motion-temp', 'pin-sweep');
  sweepOverlay.setAttribute('aria-hidden', 'true');
  sweepOverlay.style.cssText =
    'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:15;';

  const beam = document.createElement('span');
  beam.style.cssText =
    'position:absolute;inset-block:0;left:0;width:55%;pointer-events:none;background:linear-gradient(108deg,transparent 0%,rgba(242,125,22,0.34) 44%,rgba(251,191,36,0.58) 54%,transparent 100%);will-change:transform;';
  sweepOverlay.appendChild(beam);
  cardEl.appendChild(sweepOverlay);

  const tl = gsap.timeline({
    onComplete: () => {
      sweepOverlay.remove();
    },
  });

  tl.fromTo(beam, { xPercent: -130 }, { xPercent: 250, duration: 0.64, ease: 'power2.out' }, 0);

  if (badgeEl) {
    tl.fromTo(
      badgeEl,
      { scale: 2.1, rotate: -14, opacity: 0.4 },
      { scale: 0.92, rotate: 3, opacity: 1, duration: 0.22, ease: 'power3.out' },
      0.04,
    ).to(
      badgeEl,
      {
        scale: 1,
        rotate: 0,
        duration: 0.3,
        ease: 'elastic.out(1, 0.5)',
        clearProps: 'transform,opacity',
      },
      0.26,
    );
  }

  if (pinIconEl) {
    tl.fromTo(
      pinIconEl,
      { rotate: -28, scale: 1.35 },
      {
        rotate: 0,
        scale: 1,
        duration: 0.36,
        ease: 'back.out(2.4)',
        clearProps: 'transform',
      },
      0,
    );
  }

  return tl;
}

/** 彈窗開啟時內部主要區塊依序大尺度錯峰浮現 */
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
    { opacity: 0, y: 24, scale: 0.97 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.42,
      stagger: 0.07,
      ease: 'back.out(1.45)',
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
    { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' },
    0,
  );
  if (dialog) {
    tl.fromTo(
      dialog,
      { opacity: 0, y: 24, scale: 0.92 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.34,
        ease: 'back.out(1.5)',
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
    tl.to(dialog, { opacity: 0, y: 14, scale: 0.94, duration: 0.18, ease: 'power2.in' }, 0);
  }
  tl.to(el, { opacity: 0, duration: 0.18, ease: 'power2.in' }, 0);
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

/** 使用 View Transitions API 自點擊圓心執行深淺主題圓形擴散轉場；不支援或 reduced-motion 時同步切換 */
export function runCircularThemeTransition(
  applyTheme: () => void,
  origin?: { x: number; y: number },
): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined' || !shouldAnimate()) {
    applyTheme();
    return false;
  }

  const startVT = (
    document as { startViewTransition?: (cb: () => void | Promise<void>) => ViewTransitionLike }
  ).startViewTransition;
  if (typeof startVT !== 'function') {
    applyTheme();
    return false;
  }

  const x = origin?.x ?? Math.max(0, window.innerWidth - 60);
  const y = origin?.y ?? 28;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const root = document.documentElement;
  root.classList.add('theme-transitioning');

  try {
    const transition = startVT.call(document, () => {
      applyTheme();
    });

    void transition.ready
      .then(() => {
        if (typeof root.animate === 'function') {
          root.animate(
            {
              clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
            },
            {
              duration: 560,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        }
      })
      .catch(() => {
        // 忽略瀏覽器中斷或未支援 pseudoElement 動畫之例外
      });

    void transition.finished.finally(() => {
      root.classList.remove('theme-transitioning');
    });

    return true;
  } catch {
    root.classList.remove('theme-transitioning');
    applyTheme();
    return false;
  }
}

/** 基準色卡點擊切換時的斜向雙色掃描光帶與回彈效果 */
export function animatePresetCardScan(
  cardEl: HTMLElement | null,
  primaryHex: string,
  secondaryHex: string,
): gsap.core.Timeline | null {
  if (!cardEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  gsap.killTweensOf(cardEl);
  cardEl.querySelectorAll('[data-motion-temp="preset-card-scan"]').forEach((node) => node.remove());

  const beam = document.createElement('span');
  beam.setAttribute('data-motion-temp', 'preset-card-scan');
  beam.setAttribute('aria-hidden', 'true');
  beam.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:20;background:linear-gradient(112deg,transparent 12%,${primaryHex}40 36%,rgba(255,255,255,0.72) 50%,${secondaryHex}44 64%,transparent 88%);will-change:transform;`;
  cardEl.appendChild(beam);

  const tl = gsap.timeline({
    onComplete: () => {
      beam.remove();
    },
  });

  tl.fromTo(beam, { xPercent: -130 }, { xPercent: 145, duration: 0.56, ease: 'power2.out' }, 0)
    .fromTo(cardEl, { scale: 0.94 }, { scale: 1.035, duration: 0.16, ease: 'power2.out' }, 0)
    .to(cardEl, { scale: 1, duration: 0.34, ease: 'back.out(2.2)', clearProps: 'transform' }, 0.16);

  return tl;
}

/** 切換起手色票時，在預覽舞台播放高能光譜掃描光束＋頂部進度線＋內部卡片錯峰落位 */
export function animatePresetStageScan(
  stageEl: HTMLElement | null,
  itemEls: HTMLElement[],
  primaryHex: string,
  secondaryHex: string,
): gsap.core.Timeline | null {
  if (!stageEl || !shouldAnimate() || typeof document === 'undefined') {
    return null;
  }
  stageEl
    .querySelectorAll('[data-motion-temp="preset-stage-scan"]')
    .forEach((node) => node.remove());
  if (itemEls.length > 0) {
    gsap.killTweensOf(itemEls);
  }

  const overlay = document.createElement('span');
  overlay.setAttribute('data-motion-temp', 'preset-stage-scan');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText =
    'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:35;';

  const beam = document.createElement('span');
  beam.style.cssText = `position:absolute;inset-block:-12px;left:0;width:36%;transform:skewX(-8deg);pointer-events:none;background:linear-gradient(90deg,transparent 0%,${primaryHex}28 45%,${secondaryHex}44 82%,rgba(255,255,255,0.85) 98%,transparent 100%);border-right:2px solid rgba(255,255,255,0.9);will-change:transform;`;

  const topLine = document.createElement('span');
  topLine.style.cssText = `position:absolute;inset-x:0;top:0;height:3px;pointer-events:none;background:linear-gradient(90deg,${primaryHex},${secondaryHex});transform-origin:left center;will-change:transform,opacity;`;

  overlay.appendChild(beam);
  overlay.appendChild(topLine);
  stageEl.appendChild(overlay);

  const tl = gsap.timeline({
    onComplete: () => {
      overlay.remove();
    },
  });

  tl.fromTo(beam, { xPercent: -120 }, { xPercent: 320, duration: 0.68, ease: 'power2.inOut' }, 0)
    .fromTo(
      topLine,
      { scaleX: 0, opacity: 1 },
      { scaleX: 1, duration: 0.34, ease: 'power2.out' },
      0,
    )
    .to(
      topLine,
      { scaleX: 0, opacity: 0, transformOrigin: 'right center', duration: 0.34, ease: 'power2.in' },
      0.34,
    );

  if (itemEls.length > 0) {
    tl.fromTo(
      itemEls,
      { y: 14, scale: 0.985 },
      {
        y: 0,
        scale: 1,
        duration: 0.44,
        stagger: 0.045,
        ease: 'back.out(1.65)',
        clearProps: 'transform',
      },
      0.06,
    );
  }

  return tl;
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
