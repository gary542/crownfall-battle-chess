import type { PieceColor, PieceSymbol } from "@/lib/supabase/types";

export type AttackArchetype =
  | "spear_thrust"
  | "warhorse_vault"
  | "arcane_smite"
  | "hammer_quake"
  | "royal_nova"
  | "sovereign_cleave";

export interface PieceSpec {
  symbol: PieceSymbol;
  slug: "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";
  name: string;
  glyph: string;
  materialValue: number;
  standeeHeight: number;
  standeeWidth: number;
  pedestalRadius: number;
  pedestalHeight: number;
  pedestalTier: 1 | 2 | 3;
  attackArchetype: AttackArchetype;
  attackTitle: string;
}

export const PIECE_SPECS: Record<PieceSymbol, PieceSpec> = {
  p: {
    symbol: "p",
    slug: "pawn",
    name: "Vanguard Pawn",
    glyph: "♟",
    materialValue: 1,
    standeeHeight: 1.24,
    standeeWidth: 0.72,
    pedestalRadius: 0.34,
    pedestalHeight: 0.14,
    pedestalTier: 1,
    attackArchetype: "spear_thrust",
    attackTitle: "Shield-Spear Lunge",
  },
  n: {
    symbol: "n",
    slug: "knight",
    name: "Warhorse Knight",
    glyph: "♞",
    materialValue: 3,
    standeeHeight: 1.56,
    standeeWidth: 0.9,
    pedestalRadius: 0.38,
    pedestalHeight: 0.17,
    pedestalTier: 2,
    attackArchetype: "warhorse_vault",
    attackTitle: "Skyfall Vault",
  },
  b: {
    symbol: "b",
    slug: "bishop",
    name: "Mitre Cleric",
    glyph: "♝",
    materialValue: 3,
    standeeHeight: 1.58,
    standeeWidth: 0.9,
    pedestalRadius: 0.37,
    pedestalHeight: 0.17,
    pedestalTier: 2,
    attackArchetype: "arcane_smite",
    attackTitle: "Runed Crozier Smite",
  },
  r: {
    symbol: "r",
    slug: "rook",
    name: "Bastion Rook",
    glyph: "♜",
    materialValue: 5,
    standeeHeight: 1.54,
    standeeWidth: 0.92,
    pedestalRadius: 0.4,
    pedestalHeight: 0.19,
    pedestalTier: 2,
    attackArchetype: "hammer_quake",
    attackTitle: "Siege Hammer Quake",
  },
  q: {
    symbol: "q",
    slug: "queen",
    name: "Crown Queen",
    glyph: "♛",
    materialValue: 9,
    standeeHeight: 1.74,
    standeeWidth: 1.0,
    pedestalRadius: 0.42,
    pedestalHeight: 0.22,
    pedestalTier: 3,
    attackArchetype: "royal_nova",
    attackTitle: "Sovereign Blade Nova",
  },
  k: {
    symbol: "k",
    slug: "king",
    name: "High King",
    glyph: "♚",
    materialValue: 100,
    standeeHeight: 1.84,
    standeeWidth: 1.04,
    pedestalRadius: 0.44,
    pedestalHeight: 0.24,
    pedestalTier: 3,
    attackArchetype: "sovereign_cleave",
    attackTitle: "Judgment Greatsword",
  },
};

export const FACTIONS: Record<
  PieceColor,
  {
    name: string;
    subtitle: string;
    folder: "light" | "dark";
    pedestalColor: string;
    pedestalTrim: string;
    ringEmissive: string;
    vfxPrimary: string;
    vfxSecondary: string;
  }
> = {
  w: {
    name: "Radiant Order",
    subtitle: "Cracked Ivory & Burnished Gold",
    folder: "light",
    pedestalColor: "#d9ccb4",
    pedestalTrim: "#e0b354",
    ringEmissive: "#ffd578",
    vfxPrimary: "#ffdc80",
    vfxSecondary: "#fff7dd",
  },
  b: {
    name: "Obsidian Legion",
    subtitle: "Charred Basalt & Molten Crimson",
    folder: "dark",
    pedestalColor: "#1a1d26",
    pedestalTrim: "#9e242c",
    ringEmissive: "#ff3b4e",
    vfxPrimary: "#ff384c",
    vfxSecondary: "#ff9a52",
  },
};

export function getPieceTextureUrl(
  color: PieceColor,
  symbol: PieceSymbol
): string {
  const folder = FACTIONS[color].folder;
  const slug = PIECE_SPECS[symbol].slug;
  return `/assets/pieces/${folder}/${slug}.png`;
}

export const ALL_PIECE_TEXTURES: string[] = (["w", "b"] as PieceColor[]).flatMap(
  (color) =>
    (["p", "n", "b", "r", "q", "k"] as PieceSymbol[]).map((symbol) =>
      getPieceTextureUrl(color, symbol)
    )
);
