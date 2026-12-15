import {
  type RgbColor,
  linearChannelToSrgb,
  parseHexToRgb,
  rgbToHex,
  srgbChannelToLinear,
} from '@/utils/color';

export interface LinearRgb {
  r: number;
  g: number;
  b: number;
}

export interface OklabColor {
  L: number;
  a: number;
  b: number;
}

export interface OklchColor {
  L: number;
  C: number;
  H: number;
}

const GAMUT_EPSILON = 1e-6;
const ACHROMATIC_EPSILON = 1e-7;
const GAMUT_SEARCH_ITERATIONS = 28;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** 將 0–255 sRGB 轉為線性 RGB */
export function rgbToLinearRgb(rgb: RgbColor): LinearRgb {
  return {
    r: srgbChannelToLinear(rgb.r),
    g: srgbChannelToLinear(rgb.g),
    b: srgbChannelToLinear(rgb.b),
  };
}

/** 將線性 RGB 量化回 0–255 sRGB */
export function linearRgbToRgb(linear: LinearRgb): RgbColor {
  return {
    r: linearChannelToSrgb(linear.r),
    g: linearChannelToSrgb(linear.g),
    b: linearChannelToSrgb(linear.b),
  };
}

/** 依 Björn Ottosson / CSS Color Level 4 矩陣將線性 RGB 轉為 OKLab */
export function linearRgbToOklab({ r, g, b }: LinearRgb): OklabColor {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  return {
    L: 0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot,
    a: 1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot,
    b: 0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot,
  };
}

/** 將 OKLab（直傳數值）轉為線性 RGB（可能超出 [0, 1] sRGB 色域） */
function oklabValuesToLinearRgb(L: number, a: number, b: number): LinearRgb {
  const lRoot = L + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = L - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = L - 0.0894841775 * a - 1.291485548 * b;

  const l = lRoot * lRoot * lRoot;
  const m = mRoot * mRoot * mRoot;
  const s = sRoot * sRoot * sRoot;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

/** 將 OKLab 轉為線性 RGB（可能超出 [0, 1] sRGB 色域） */
export function oklabToLinearRgb({ L, a, b }: OklabColor): LinearRgb {
  return oklabValuesToLinearRgb(L, a, b);
}

/** 將 OKLab 轉為極座標 OKLCH；無彩色（C < 1e-7）時將 C 與 H 歸零 */
export function oklabToOklch({ L, a, b }: OklabColor): OklchColor {
  const C = Math.hypot(a, b);
  if (C < ACHROMATIC_EPSILON) {
    return { L, C: 0, H: 0 };
  }
  const H = (((Math.atan2(b, a) * RAD_TO_DEG) % 360) + 360) % 360;
  return { L, C, H };
}

/** 將極座標 OKLCH 轉為直角座標 OKLab */
export function oklchToOklab({ L, C, H }: OklchColor): OklabColor {
  const rad = H * DEG_TO_RAD;
  return {
    L,
    a: C * Math.cos(rad),
    b: C * Math.sin(rad),
  };
}

/** 解析 Hex 色碼並轉換為 OKLCH；無效色碼拋出 RangeError */
export function hexToOklch(rawHex: string): OklchColor {
  const rgb = parseHexToRgb(rawHex);
  if (!rgb) {
    throw new RangeError(`Invalid hex color: "${rawHex}"`);
  }
  return oklabToOklch(linearRgbToOklab(rgbToLinearRgb(rgb)));
}

/** 判斷線性 RGB 是否落於 sRGB 立方體色域內（含極小容差消除邊界浮點誤差） */
export function isInSrgbGamut({ r, g, b }: LinearRgb, epsilon = GAMUT_EPSILON): boolean {
  return (
    r >= -epsilon &&
    r <= 1 + epsilon &&
    g >= -epsilon &&
    g <= 1 + epsilon &&
    b >= -epsilon &&
    b <= 1 + epsilon
  );
}

/**
 * 固定明度 L 與色相 H，以二分搜尋收斂彩度 C 至合法 sRGB 色域，避免直接 clamp 造成色相漂移。
 */
export function gamutMapOklchToRgb(lch: OklchColor): RgbColor {
  if (lch.L <= 0) {
    return { r: 0, g: 0, b: 0 };
  }
  if (lch.L >= 1) {
    return { r: 255, g: 255, b: 255 };
  }

  const L = lch.L;
  const rad = lch.H * DEG_TO_RAD;
  const cosH = Math.cos(rad);
  const sinH = Math.sin(rad);
  const toLinear = (C: number): LinearRgb => oklabValuesToLinearRgb(L, C * cosH, C * sinH);

  const targetC = Math.max(0, lch.C);
  const direct = toLinear(targetC);
  if (isInSrgbGamut(direct)) {
    return linearRgbToRgb(direct);
  }

  let low = 0;
  let high = targetC;
  for (let i = 0; i < GAMUT_SEARCH_ITERATIONS; i += 1) {
    const mid = (low + high) / 2;
    if (isInSrgbGamut(toLinear(mid))) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return linearRgbToRgb(toLinear(low));
}

/** 將 OKLCH 色域收斂後格式化為大寫 6 碼 `#RRGGBB` */
export function oklchToGamutMappedHex(lch: OklchColor): string {
  return rgbToHex(gamutMapOklchToRgb(lch));
}
