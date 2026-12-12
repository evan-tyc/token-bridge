import type { SegmentedOption, TextZoomPercent, VisionSimulationFilter } from '@/types/tokens';

/** 預覽舞台紅綠色弱 SVG 濾鏡 id（PreviewStage 為單一實例） */
export const DEUTERANOPIA_FILTER_ID = 'preview-sim-deuteranopia';

/** Machado (2009) Deuteranopia 完整矩陣（severity 1.0，同 Chrome DevTools），4×5 feColorMatrix */
export const DEUTERANOPIA_MATRIX_VALUES =
  '0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0';

export const BLUR_SIMULATION_PX = 1.5;

export const VISION_FILTER_OPTIONS: readonly SegmentedOption<VisionSimulationFilter>[] = [
  { value: 'none', label: '正常', title: '正常視覺（無濾鏡）' },
  {
    value: 'deuteranopia',
    label: '紅綠色弱',
    title: '紅綠色弱模擬（Deuteranopia）：檢驗 WCAG 1.4.1 不單靠紅綠傳達狀態',
  },
  {
    value: 'grayscale',
    label: '灰階',
    title: '全灰階：抽離色相，檢查明度階層、主次按鈕權重與黑白列印',
  },
  { value: 'blur', label: '模糊', title: '輕度模糊：模擬未矯正視力或失焦投影' },
];

export const TEXT_ZOOM_OPTIONS: readonly SegmentedOption<TextZoomPercent>[] = [
  { value: 100, label: '100%', title: '原始基準字級' },
  { value: 150, label: '150%', title: '基準字級 × 1.5' },
  {
    value: 200,
    label: '200%',
    title: 'WCAG 1.4.4：基準字級 × 2，內容不得截斷或遺失',
  },
];
