import type { AiTier } from "@/lib/supabase/types";

export interface AiTierSpec {
  tier: AiTier;
  name: string;
  title: string;
  eloLabel: string;
  description: string;
  skillLevel: number;
  limitStrength: boolean;
  uciElo?: number;
  depth: number;
  moveTimeMs: number;
  minThinkMs: number;
  badgeColor: string;
}

export const AI_TIERS: Record<AiTier, AiTierSpec> = {
  1: {
    tier: 1,
    name: "Squire",
    title: "Apprentice Tactician",
    eloLabel: "~850 Elo",
    description: "Forgiving skirmishes ideal for learning pieces and enjoying duels.",
    skillLevel: 1,
    limitStrength: true,
    uciElo: 1320,
    depth: 3,
    moveTimeMs: 220,
    minThinkMs: 420,
    badgeColor: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  },
  2: {
    tier: 2,
    name: "Vanguard",
    title: "Battlefield Captain",
    eloLabel: "~1350 Elo",
    description: "Balanced tactical play that punishes blunders without feeling unfair.",
    skillLevel: 6,
    limitStrength: true,
    uciElo: 1450,
    depth: 6,
    moveTimeMs: 400,
    minThinkMs: 480,
    badgeColor: "text-amber-300 border-amber-500/40 bg-amber-500/10",
  },
  3: {
    tier: 3,
    name: "Commander",
    title: "Siege Strategist",
    eloLabel: "~1850 Elo",
    description: "Sharp combinations, disciplined development, and relentless pressure.",
    skillLevel: 13,
    limitStrength: true,
    uciElo: 1850,
    depth: 10,
    moveTimeMs: 650,
    minThinkMs: 520,
    badgeColor: "text-orange-300 border-orange-500/40 bg-orange-500/10",
  },
  4: {
    tier: 4,
    name: "Overlord",
    title: "Grandmaster Engine",
    eloLabel: "2500+ Elo",
    description: "Full Stockfish 19 NNUE strength. Every weak square will be punished.",
    skillLevel: 20,
    limitStrength: false,
    depth: 14,
    moveTimeMs: 1100,
    minThinkMs: 560,
    badgeColor: "text-rose-300 border-rose-500/40 bg-rose-500/10",
  },
};

export const AI_TIER_LIST: AiTierSpec[] = [
  AI_TIERS[1],
  AI_TIERS[2],
  AI_TIERS[3],
  AI_TIERS[4],
];
