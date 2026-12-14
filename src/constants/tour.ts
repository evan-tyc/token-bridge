import type { WorkbenchControlTab } from '@/types/tokens';

export type TourStepId = 'colors' | 'wcag' | 'preview' | 'export';
export type TourPlacement = 'right' | 'left' | 'bottom' | 'top';

export interface TourStepConfig {
  id: TourStepId;
  stepNumber: string;
  title: string;
  description: string;
  targetSelector: string;
  preferredPlacement: TourPlacement;
  requireTab?: WorkbenchControlTab;
  scrollTargetId?: string;
}

/** 桌機版（>= lg）4 步聚光燈互動導覽設定 */
export const DESKTOP_TOUR_STEPS: readonly TourStepConfig[] = [
  {
    id: 'colors',
    stepNumber: '01',
    title: '基準色卡與色彩配置',
    description:
      '先切換 4 組起手風格或微調 6 個核心色彩，右側預覽畫面會零延遲同步更新，也支援最多 30 步復原。',
    targetSelector: '[data-tour-target="colors"]',
    preferredPlacement: 'right',
    requireTab: 'controls',
    scrollTargetId: 'section-swatches-heading',
  },
  {
    id: 'wcag',
    stepNumber: '02',
    title: 'WCAG 紅綠燈與一鍵修正',
    description:
      '即時檢核 5 組文字與按鈕對比度；遇紅燈時會自動算出 OKLCH 智慧調色或字色切換方案，一鍵修正且可單步復原。',
    targetSelector: '[data-tour-target="wcag"]',
    preferredPlacement: 'right',
    requireTab: 'controls',
    scrollTargetId: 'section-wcag-heading',
  },
  {
    id: 'preview',
    stepNumber: '03',
    title: '即時預覽與無障礙模擬',
    description:
      '可切換桌機寬幅與手機 375px 雙視角，或展開「無障礙模擬」測試紅綠色弱、文字縮放 200% 與文字間距壓力。',
    targetSelector: '[data-tour-target="preview"]',
    preferredPlacement: 'left',
  },
  {
    id: 'export',
    stepNumber: '04',
    title: '深淺外殼與匯出／分享',
    description:
      '可切換無色偏深淺工作台校準深色系配色，定案後點擊「匯出／分享」即可複製網址或下載 4 種設計系統格式。',
    targetSelector: '[data-tour-target="export"]',
    preferredPlacement: 'bottom',
  },
];
