export type ViewportPreview = 'desktop' | 'mobile';
export type VisionSimulationFilter = 'none' | 'deuteranopia' | 'grayscale' | 'blur';
export type TextZoomPercent = 100 | 150 | 200;

export interface PreviewA11ySimulationState {
  visionFilter: VisionSimulationFilter;
  textZoom: TextZoomPercent;
  textSpacingStress: boolean;
}

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
  title?: string;
}

export type PrimaryTextMode = 'light' | 'dark';
export type TokenColorKey = keyof DesignTokenConfig['colors'];
export type TokenFontFamilyId = 'system' | 'inter-noto-sans' | 'noto-serif-tc' | 'chiron-goround';
export type TokenSpacingDensity = 'compact' | 'comfortable' | 'spacious';
export type TokenShadowElevation = 'flat' | 'soft' | 'elevated';
export type ExportFormat = 'root' | 'tailwind' | 'dtcg' | 'stitch';
export type WorkbenchControlTab = 'controls' | 'bookmarks';
export type WorkbenchTheme = 'light' | 'dark';

export interface TokenFontOption {
  id: TokenFontFamilyId;
  label: string;
  shortLabel: string;
  cssStack: string;
  figmaFamily: string;
  stitchFamily: string;
  shareCode: 's' | 'n' | 'r' | 'h';
  googleFontsHref?: string;
}

export interface TokenSpacingOption {
  id: TokenSpacingDensity;
  label: string;
  scale: number;
  unitPx: number;
  basePx: number;
  shareCode: 'c' | 'm' | 'p';
}

export interface TokenShadowOption {
  id: TokenShadowElevation;
  label: string;
  shortHint: string;
  borderWidthPx: number;
  lightBorderOpacity: number;
  darkBorderOpacity: number;
  usePrimaryTextForDarkBorder?: boolean;
  lightCss: string;
  darkCss: string;
  shareCode: 'f' | 's' | 'e';
}

export interface ExportFormatMeta {
  id: ExportFormat;
  label: string;
  shortLabel: string;
  filename: string;
  mimeType: string;
}

export type TokenPresetId = 'ultramarine' | 'terracotta' | 'pine' | 'midnight';

export interface TokenPreset {
  id: TokenPresetId;
  code: 'A' | 'B' | 'C' | 'D';
  name: string;
  label: string;
  tagline: string;
  colors: DesignTokenConfig['colors'];
  primaryTextMode: PrimaryTextMode;
  radiusPx: number;
  fontFamily: TokenFontFamilyId;
  spacingDensity: TokenSpacingDensity;
  shadowElevation: TokenShadowElevation;
}

export interface SurfaceSeparationWarning {
  ratio: number;
  reason: string;
  recommendedElevation: 'flat';
}

export type WcagPairId =
  | 'textPrimaryOnBackground'
  | 'textPrimaryOnSurface'
  | 'textMutedOnBackground'
  | 'textMutedOnSurface'
  | 'onPrimaryOnPrimary';

export interface DesignTokenConfig {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    textPrimary: string;
    textMuted: string;
  };
  primaryTextMode: PrimaryTextMode;
  radiusPx: number;
  fontSizeBasePx: number;
  fontFamily: TokenFontFamilyId;
  spacingDensity: TokenSpacingDensity;
  shadowElevation: TokenShadowElevation;
}

export interface LocalColorBookmark {
  id: string;
  name: string;
  tokens: DesignTokenConfig;
  liked: boolean;
  isFinal: boolean;
  createdAt: string;
}

export interface WcagCheckResult {
  pairId: WcagPairId;
  pairName: string;
  ratio: number;
  passAA: boolean;
  passAAA: boolean;
  suggestedFixHex?: string;
  suggestedPrimaryTextMode?: PrimaryTextMode;
  unfixableReason?: string;
}

export type DualBackgroundPolarity = 'light' | 'dark';
export type DualBackgroundTargetKey = 'background' | 'surface';
export type DualBackgroundFixColorKey = 'background' | 'surface' | 'textPrimary' | 'textMuted';

export type DualBackgroundColorPatch = Partial<
  Pick<DesignTokenConfig['colors'], DualBackgroundFixColorKey>
>;

export interface DualBackgroundFixOption {
  polarity: DualBackgroundPolarity;
  adjustedBgKey: DualBackgroundTargetKey;
  targetBgHex: string;
  previewTextHex: string;
  patch: DualBackgroundColorPatch;
  changedKeys: readonly DualBackgroundFixColorKey[];
  changeCount: number;
}

export interface DualBackgroundConflict {
  darkBgKey: DualBackgroundTargetKey;
  lightBgKey: DualBackgroundTargetKey;
  description: string;
  options: readonly [DualBackgroundFixOption, DualBackgroundFixOption];
}

export interface WcagPairFixOutcome {
  pairId: WcagPairId;
  kind: 'color' | 'primaryTextMode';
  message: string;
  changedKeys?: readonly TokenColorKey[];
}

export interface DualBackgroundFixOutcome {
  kind: 'dualBackground';
  polarity: DualBackgroundPolarity;
  changedKeys: readonly DualBackgroundFixColorKey[];
  message: string;
}

export type WcagFixOutcome = WcagPairFixOutcome | DualBackgroundFixOutcome;

export interface WcagFixAnimationEvent {
  nonce: number;
  prevRatios: Readonly<Record<WcagPairId, number>>;
  prevPassAA: Readonly<Record<WcagPairId, boolean>>;
}

export interface PresetScanAnimationEvent {
  nonce: number;
  presetId: TokenPresetId;
  primaryHex: string;
  secondaryHex: string;
}

export interface TokenHistoryEntry {
  snapshot: DesignTokenConfig;
  label: string;
  coalesceKey?: string;
  timestamp: number;
}

export interface TokenHistoryStepOutcome {
  label: string;
}

export interface ThemeProposal {
  id: string;
  roomId: string;
  name: string;
  authorNickname: string;
  authorUserId: string;
  note: string;
  tokens: DesignTokenConfig;
  votes: number;
  hasVoted?: boolean;
  isFinal: boolean;
  createdAt: string;
}

export interface ToggleVoteResult {
  voted: boolean;
  votes: number;
}

export interface RoomProposalsResponse {
  roomExists: boolean;
  proposals: ThemeProposal[];
}
