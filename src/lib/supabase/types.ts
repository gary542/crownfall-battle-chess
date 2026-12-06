export type ArenaId = "obsidian_forge" | "moonlit_sanctum" | "sunlit_citadel";
export type CinematicsMode = "all" | "major" | "fast" | "off";
export type AiTier = 1 | 2 | 3 | 4;
export type PieceColor = "w" | "b";
export type PieceSymbol = "p" | "n" | "b" | "r" | "q" | "k";

export interface ProfileRow {
  id: string;
  email: string;
  username: string;
  display_name: string;
  preferred_arena: ArenaId;
  cinematics_mode: CinematicsMode;
  wins: number;
  losses: number;
  draws: number;
  highest_tier_beaten: number;
  created_at: string;
  updated_at: string;
}

export interface MatchRow {
  id: string;
  player_id: string;
  mode: "vs_ai" | "local_pvp";
  player_color: PieceColor;
  ai_tier: AiTier;
  arena_id: ArenaId;
  status: "active" | "completed" | "abandoned";
  result: "player_win" | "ai_win" | "draw" | null;
  termination: string | null;
  fen: string;
  pgn: string;
  move_count: number;
  captures_count: number;
  created_at: string;
  updated_at: string;
}
