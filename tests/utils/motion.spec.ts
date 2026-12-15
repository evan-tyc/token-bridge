import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  animateBookmarkPinPromote,
  animateContrastNumber,
  animateDotRipple,
  animateHeartToggle,
  animatePresetCardScan,
  animatePresetStageScan,
  animatePulse,
  animateRectTo,
  animateSwatchFlash,
  animateWcagRowSweep,
  createMotionContext,
  enterModal,
  leaveModal,
  resolveElement,
  runCircularThemeTransition,
  shouldAnimate,
  spawnHeartParticles,
} from '@/utils/motion';

function mockReducedMotion(reduced: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? reduced : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('motion utilities', () => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia');

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia);
    } else {
      Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  it('respects prefers-reduced-motion in shouldAnimate()', () => {
    mockReducedMotion(false);
    expect(shouldAnimate()).toBe(true);

    mockReducedMotion(true);
    expect(shouldAnimate()).toBe(false);
  });

  it('resolves native HTMLElement and Vue component proxy $el cleanly', () => {
    const div = document.createElement('div');
    expect(resolveElement(div)).toBe(div);
    expect(resolveElement({ $el: div })).toBe(div);
    expect(resolveElement({ $el: document.createTextNode('x') })).toBeNull();
    expect(resolveElement(null)).toBeNull();
  });

  it('short-circuits pulse, sweep, ripple, swatch flash, and heart particles under reduced motion', () => {
    mockReducedMotion(true);
    const div = document.createElement('div');
    document.body.appendChild(div);

    expect(animatePulse(div)).toBeNull();
    expect(animateWcagRowSweep(div)).toBeNull();
    expect(animateDotRipple(div)).toBeNull();
    expect(animateSwatchFlash(div)).toBeNull();
    expect(animateHeartToggle(div, true)).toBeNull();
    expect(spawnHeartParticles(div)).toBeNull();
    expect(animateBookmarkPinPromote(div, div, div)).toBeNull();
    expect(animatePresetCardScan(div, '#1D4ED8', '#0369A1')).toBeNull();
    expect(animatePresetStageScan(div, [div], '#1D4ED8', '#0369A1')).toBeNull();
    expect(div.querySelectorAll('[data-motion-temp]')).toHaveLength(0);

    div.remove();
  });

  it('creates temporary DOM nodes for sweep, ripple, heart particles, pin promote, and preset scans when motion is enabled', () => {
    mockReducedMotion(false);
    const host = document.createElement('div');
    const card = document.createElement('div');
    const badge = document.createElement('span');
    const stage = document.createElement('div');
    const stageChild = document.createElement('div');
    stage.appendChild(stageChild);
    document.body.append(host, card, badge, stage);

    const sweep = animateWcagRowSweep(host);
    const ripple = animateDotRipple(host);
    const particles = spawnHeartParticles(host);
    const pinPromote = animateBookmarkPinPromote(card, badge);
    const cardScan = animatePresetCardScan(card, '#1D4ED8', '#0369A1');
    const stageScan = animatePresetStageScan(stage, [stageChild], '#1D4ED8', '#0369A1');

    expect(host.querySelector('[data-motion-temp="wcag-sweep"]')).not.toBeNull();
    expect(host.querySelector('[data-motion-temp="dot-ripple"]')).not.toBeNull();
    expect(host.querySelector('[data-motion-temp="heart-ring"]')).not.toBeNull();
    const particleGroup = host.querySelector('[data-motion-temp="heart-particles"]');
    expect(particleGroup).not.toBeNull();
    expect(particleGroup?.children).toHaveLength(12);
    expect(card.querySelector('[data-motion-temp="pin-sweep"]')).not.toBeNull();
    expect(card.querySelector('[data-motion-temp="preset-card-scan"]')).not.toBeNull();
    expect(stage.querySelector('[data-motion-temp="preset-stage-scan"]')).not.toBeNull();

    sweep?.kill();
    ripple?.kill();
    particles?.kill();
    pinPromote?.kill();
    cardScan?.kill();
    stageScan?.kill();
    host.remove();
    card.remove();
    badge.remove();
    stage.remove();
  });

  it('runs circular view transition when supported and falls back synchronously otherwise', async () => {
    const applySync = vi.fn();
    mockReducedMotion(true);
    expect(runCircularThemeTransition(applySync, { x: 100, y: 40 })).toBe(false);
    expect(applySync).toHaveBeenCalledTimes(1);

    mockReducedMotion(false);
    const originalStartVT = Object.getOwnPropertyDescriptor(document, 'startViewTransition');
    const originalAnimate = Object.getOwnPropertyDescriptor(document.documentElement, 'animate');

    // Fallback when startViewTransition is unavailable
    Reflect.deleteProperty(document, 'startViewTransition');
    const applyNoApi = vi.fn();
    expect(runCircularThemeTransition(applyNoApi, { x: 100, y: 40 })).toBe(false);
    expect(applyNoApi).toHaveBeenCalledTimes(1);

    // Supported path invokes startViewTransition and element.animate on ::view-transition-new(root)
    let resolveReady!: () => void;
    let resolveFinished!: () => void;
    const ready = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });
    const finished = new Promise<void>((resolve) => {
      resolveFinished = resolve;
    });

    const animateMock = vi.fn();
    const startViewTransitionMock = vi.fn((cb: () => void) => {
      cb();
      return { ready, finished };
    });

    Object.defineProperty(document.documentElement, 'animate', {
      configurable: true,
      writable: true,
      value: animateMock,
    });
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      writable: true,
      value: startViewTransitionMock,
    });

    const applyVT = vi.fn();
    expect(runCircularThemeTransition(applyVT, { x: 240, y: 32 })).toBe(true);
    expect(applyVT).toHaveBeenCalledTimes(1);
    expect(startViewTransitionMock).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains('theme-transitioning')).toBe(true);

    resolveReady();
    await Promise.resolve();
    await Promise.resolve();
    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock.mock.calls[0]?.[0]).toMatchObject({
      clipPath: [expect.stringContaining('circle(0px at 240px 32px)'), expect.any(String)],
    });
    expect(animateMock.mock.calls[0]?.[1]).toMatchObject({
      pseudoElement: '::view-transition-new(root)',
    });

    resolveFinished();
    await Promise.resolve();
    await Promise.resolve();
    expect(document.documentElement.classList.contains('theme-transitioning')).toBe(false);

    if (originalStartVT) {
      Object.defineProperty(document, 'startViewTransition', originalStartVT);
    } else {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
    if (originalAnimate) {
      Object.defineProperty(document.documentElement, 'animate', originalAnimate);
    } else {
      Reflect.deleteProperty(document.documentElement, 'animate');
    }
  });

  it('completes contrast number roll synchronously when reduced motion is active', () => {
    mockReducedMotion(true);
    const onUpdate = vi.fn();
    const onComplete = vi.fn();

    const tween = animateContrastNumber(2.1, 7.24, onUpdate, onComplete);
    expect(tween).toBeNull();
    expect(onUpdate).toHaveBeenCalledWith(7.24);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('calls done() synchronously on modal transition hooks when reduced motion is active', () => {
    mockReducedMotion(true);
    const el = document.createElement('div');
    el.innerHTML = '<div role="dialog"></div>';

    [enterModal, leaveModal].forEach((hook) => {
      const done = vi.fn();
      hook(el, done);
      expect(done).toHaveBeenCalledTimes(1);
    });
  });

  it('snaps target rect immediately under reduced motion', () => {
    mockReducedMotion(true);
    const rect = { x: 0, y: 0, width: 100, height: 100 };
    const onUpdate = vi.fn();
    const onComplete = vi.fn();

    const tween = animateRectTo(
      rect,
      { x: 24, y: 48, width: 240, height: 180 },
      { onUpdate, onComplete },
    );

    expect(tween).toBeNull();
    expect(rect).toEqual({ x: 24, y: 48, width: 240, height: 180 });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('reverts active timelines via createMotionContext and supports skipScale on animateWcagRowSweep', () => {
    mockReducedMotion(false);
    const host = document.createElement('div');
    document.body.appendChild(host);

    const ctx = createMotionContext();
    let tl: ReturnType<typeof animateWcagRowSweep> = null;
    ctx.add(() => {
      tl = animateWcagRowSweep(host, { skipScale: true });
    });

    expect(tl).not.toBeNull();
    tl!.progress(0.5);
    expect(tl!.isActive()).toBe(true);
    expect(ctx.data.length).toBeGreaterThan(0);
    expect(host.querySelector('[data-motion-temp="wcag-sweep"]')).not.toBeNull();
    expect(host.style.transform).toBe('');

    ctx.revert();
    expect(tl!.isActive()).toBe(false);
    expect(ctx.data).toHaveLength(0);
    host.remove();
  });
});
