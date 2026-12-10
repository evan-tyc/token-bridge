export type ViewportPreview = 'desktop' | 'mobile';
export type PrimaryTextMode = 'light' | 'dark';
export type TokenColorKey = keyof DesignTokenConfig['colors'];
export type ExportFormat = 'root' | 'tailwind';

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
