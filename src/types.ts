export type RatingMode = 'OFF' | 'SCALE_1_5' | 'DUPR';
export type RotationMode = 'SOCIAL_MIX' | 'KOTC';
export type PaymentMethod = 'Cash' | 'GCash' | 'Maya' | 'Bank';
export type PlayerStatus = 'active' | 'paused' | 'playing' | 'slotted' | 'waitlisted';

export interface Player {
  id: string;
  name: string;
  rating: number;
  ratingMode: RatingMode;
  status: PlayerStatus;
  gamesPlayed: number;
  roundsWaited: number;
  consecutiveGames: number;
  manualSwapBoost: boolean;
  paid: boolean;
  paymentMethod: PaymentMethod | null;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  partnersPlayed: Record<string, number>;
  opponentsPlayed: Record<string, number>;
  fixedPartnerId: string | null;
  restGamesRemaining: number;
  queuedAt: number | null;
}

export interface Team {
  players: [Player, Player];
}

export interface Match {
  id: string;
  courtId: string;
  team1: Team;
  team2: Team;
  score1: number;
  score2: number;
  startedAt: number;
}

export interface Court {
  id: string;
  name: string;
  activeMatch: Match | null;
  slots: (Player | null)[];
}

export interface Settings {
  courtCount: number;
  rotationMode: RotationMode;
  ratingMode: RatingMode;
  skillBalancing: boolean;
  maxConsecutiveGames: number;
  currencySymbol: string;
  sessionFee: number;
  openPlayFee: number;
  courtRentalFee: number;
  splitFee: boolean;
  clubName: string;
  sessionName: string;
  ratingsHidden: boolean;
  scoringMatch: boolean;
  gameDuration: number; // minutes per game
}

export interface SessionState {
  players: Player[];
  courts: Court[];
  settings: Settings;
  matchHistory: Match[];
  meetEnded: boolean;
  darkMode: boolean;
}

export type SortKey = 'wins' | 'winPct' | 'pointDiff';

export interface PendingCheckIn {
  id: string;
  name: string;
  timestamp: number;
}
