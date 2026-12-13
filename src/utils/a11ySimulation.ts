import { BLUR_SIMULATION_PX, DEUTERANOPIA_FILTER_ID } from '@/constants/a11ySimulation';
import type {
  PreviewA11ySimulationState,
  TextZoomPercent,
  VisionSimulationFilter,
} from '@/types/tokens';

/** 建立預設的無障礙檢視模擬狀態 */
export function createDefaultA11ySimulation(): PreviewA11ySimulationState {
  return {
    visionFilter: 'none',
    textZoom: 100,
    textSpacingStress: false,
  };
}

/** 視覺模擬濾鏡轉成 CSS filter 值 */
export function resolveVisionFilterCss(filter: VisionSimulationFilter): string {
  switch (filter) {
    case 'deuteranopia':
      return `url(#${DEUTERANOPIA_FILTER_ID})`;
    case 'grayscale':
      return 'grayscale(100%)';
    case 'blur':
      return `blur(${BLUR_SIMULATION_PX}px)`;
    default:
      return 'none';
  }
}

/** WCAG 1.4.4 真實文字縮放：基準字級 × 倍數（不使用 transform: scale） */
export function resolveZoomedFontSizePx(basePx: number, zoom: TextZoomPercent): number {
  return (basePx * zoom) / 100;
}

/** 計算目前啟用中的模擬項數（濾鏡、非 100% 縮放、間距壓力各算 1） */
export function countActiveA11ySimulations(state: PreviewA11ySimulationState): number {
  return (
    (state.visionFilter !== 'none' ? 1 : 0) +
    (state.textZoom !== 100 ? 1 : 0) +
    (state.textSpacingStress ? 1 : 0)
  );
}
