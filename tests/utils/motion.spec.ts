import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  animateContrastNumber,
  animateCountdownBar,
  animateDotRipple,
  animateHeartToggle,
  animatePulse,
  animateRectTo,
  animateSwatchFlash,
  animateWcagRowSweep,
  captureFlipState,
  enterModal,
  leaveModal,
  playFlipFrom,
  resolveElement,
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

  it('short-circuits Flip, pulse, sweep, ripple, swatch flash, countdown bar, and heart particles under reduced motion', () => {
    mockReducedMotion(true);
    const div = document.createElement('div');
    document.body.appendChild(div);

    const state = captureFlipState(div);
    expect(state).toBeNull();
    expect(playFlipFrom(state)).toBeNull();
    expect(animatePulse(div)).toBeNull();
    expect(animateWcagRowSweep(div)).toBeNull();
    expect(animateDotRipple(div)).toBeNull();
    expect(animateSwatchFlash(div)).toBeNull();
    expect(animateHeartToggle(div, true)).toBeNull();
    expect(spawnHeartParticles(div)).toBeNull();
    expect(animateCountdownBar(div, 2400)).toBeNull();
    expect(div.querySelectorAll('[data-motion-temp]')).toHaveLength(0);

    div.remove();
  });

  it('creates temporary SVG/DOM nodes for sweep, ripple, and heart particles when motion is enabled', () => {
    mockReducedMotion(false);
    const host = document.createElement('div');
    document.body.appendChild(host);

    const sweep = animateWcagRowSweep(host);
    const ripple = animateDotRipple(host);
    const particles = spawnHeartParticles(host);

    expect(host.querySelector('[data-motion-temp="wcag-sweep"]')).not.toBeNull();
    expect(host.querySelector('[data-motion-temp="dot-ripple"]')).not.toBeNull();
    const svg = host.querySelector('[data-motion-temp="heart-particles"]');
    expect(svg).not.toBeNull();
    expect(svg?.children).toHaveLength(8);

    sweep?.kill();
    ripple?.kill();
    particles?.kill();
    host.remove();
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
});
