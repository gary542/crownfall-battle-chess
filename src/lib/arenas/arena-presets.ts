import type { ArenaId } from "@/lib/supabase/types";

export interface ArenaPreset {
  id: ArenaId;
  name: string;
  tagline: string;
  background: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  lightTileColor: string;
  darkTileColor: string;
  boardFrameColor: string;
  boardTrimColor: string;
  ambientColor: string;
  ambientIntensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  underGlowColor: string;
  particleColor: string;
  particleCount: number;
  particleRiseSpeed: number;
  badgeGradient: string;
}

export const ARENA_PRESETS: Record<ArenaId, ArenaPreset> = {
  obsidian_forge: {
    id: "obsidian_forge",
    name: "Obsidian Forge",
    tagline: "Volcanic embers rising beneath forged basalt",
    background: "#0d090a",
    fogColor: "#140b0c",
    fogNear: 12,
    fogFar: 32,
    lightTileColor: "#9c8d7b",
    darkTileColor: "#231d21",
    boardFrameColor: "#171316",
    boardTrimColor: "#c88a36",
    ambientColor: "#ffd1b3",
    ambientIntensity: 0.72,
    keyLightColor: "#fff0d6",
    keyLightIntensity: 2.3,
    rimLightColor: "#ff5a2f",
    rimLightIntensity: 1.5,
    underGlowColor: "#ff4818",
    particleColor: "#ff7a33",
    particleCount: 110,
    particleRiseSpeed: 0.55,
    badgeGradient: "from-amber-600/30 via-red-900/40 to-stone-950",
  },
  moonlit_sanctum: {
    id: "moonlit_sanctum",
    name: "Moonlit Sanctum",
    tagline: "Silver cathedral marble bathed in arcane starlight",
    background: "#070b16",
    fogColor: "#0a1022",
    fogNear: 13,
    fogFar: 34,
    lightTileColor: "#a8b4c7",
    darkTileColor: "#1d273b",
    boardFrameColor: "#121826",
    boardTrimColor: "#8ca8d9",
    ambientColor: "#c2d8ff",
    ambientIntensity: 0.8,
    keyLightColor: "#e6f0ff",
    keyLightIntensity: 2.15,
    rimLightColor: "#4f8cff",
    rimLightIntensity: 1.45,
    underGlowColor: "#3368ff",
    particleColor: "#8fc2ff",
    particleCount: 100,
    particleRiseSpeed: 0.25,
    badgeGradient: "from-sky-500/25 via-indigo-950/50 to-slate-950",
  },
  sunlit_citadel: {
    id: "sunlit_citadel",
    name: "Sunlit Citadel",
    tagline: "Golden-hour limestone terrace above the clouds",
    background: "#16120c",
    fogColor: "#1f180f",
    fogNear: 14,
    fogFar: 35,
    lightTileColor: "#d9ccb2",
    darkTileColor: "#4a3b2c",
    boardFrameColor: "#2a2119",
    boardTrimColor: "#e0b354",
    ambientColor: "#ffe9c2",
    ambientIntensity: 0.92,
    keyLightColor: "#fff4d9",
    keyLightIntensity: 2.5,
    rimLightColor: "#f5b041",
    rimLightIntensity: 1.25,
    underGlowColor: "#d99b38",
    particleColor: "#ffe08c",
    particleCount: 90,
    particleRiseSpeed: 0.18,
    badgeGradient: "from-yellow-500/25 via-amber-900/35 to-stone-950",
  },
};

export const ARENA_LIST: ArenaPreset[] = Object.values(ARENA_PRESETS);
