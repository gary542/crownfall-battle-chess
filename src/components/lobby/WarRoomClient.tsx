"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AI_TIER_LIST, AI_TIERS } from "@/lib/chess/ai-tiers";
import { ARENA_LIST, ARENA_PRESETS } from "@/lib/arenas/arena-presets";
import type {
  AiTier,
  ArenaId,
  CinematicsMode,
  MatchRow,
  PieceColor,
  ProfileRow,
} from "@/lib/supabase/types";
import {
  Crown,
  Swords,
  Trophy,
  Flame,
  LogOut,
  Play,
  Sparkles,
  Loader2,
  Shuffle,
  History,
} from "lucide-react";

interface WarRoomClientProps {
  profile: ProfileRow;
  initialMatches: MatchRow[];
}

const CINEMATIC_OPTIONS: { id: CinematicsMode; label: string; sub: string }[] = [
  { id: "all", label: "Every Duel", sub: "Full clash on every capture" },
  { id: "major", label: "Major Only", sub: "Skip pawn-vs-pawn duels" },
  { id: "fast", label: "Fast Clashes", sub: "Snappy 0.6s combat FX" },
  { id: "off", label: "Classic", sub: "Instant tactical moves" },
];

export function WarRoomClient({ profile, initialMatches }: WarRoomClientProps) {
  const router = useRouter();
  const [aiTier, setAiTier] = useState<AiTier>(2);
  const [playerColor, setPlayerColor] = useState<PieceColor | "random">("w");
  const [arenaId, setArenaId] = useState<ArenaId>(
    profile.preferred_arena || "obsidian_forge"
  );
  const [cinematicsMode, setCinematicsMode] = useState<CinematicsMode>(
    profile.cinematics_mode || "all"
  );
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLaunchBattle() {
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aiTier,
          playerColor,
          arenaId,
          cinematicsMode,
        }),
      });
      const json = (await res.json()) as { match?: MatchRow; error?: string };
      if (!res.ok || !json.match) {
        setError(json.error || "Failed to start battle.");
        return;
      }
      router.push(`/play/${json.match.id}?cinematics=${cinematicsMode}`);
    } catch {
      setError("Network error while creating battle.");
    } finally {
      setLaunching(false);
    }
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const totalGames = profile.wins + profile.losses + profile.draws;
  const winRate =
    totalGames > 0 ? Math.round((profile.wins / totalGames) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#09080a] text-stone-100">
      {/* Top War Room Header */}
      <header className="sticky top-0 z-30 border-b border-stone-800/80 bg-stone-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-[0.2em] text-stone-100">
                CROWNFALL
              </div>
              <div className="text-[10px] tracking-[0.22em] text-amber-300/70 uppercase">
                War Room
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/70 px-3.5 py-2 sm:flex">
              <Trophy className="h-4 w-4 text-amber-300" />
              <div className="text-xs">
                <span className="font-semibold text-stone-100">
                  {profile.display_name}
                </span>
                <span className="ml-2 text-stone-400">
                  {profile.wins}W · {profile.losses}L · {profile.draws}D
                  {totalGames > 0 ? ` (${winRate}%)` : ""}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-800 bg-stone-900/80 px-3 py-2 text-xs font-medium text-stone-300 transition hover:border-rose-500/40 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-8 px-6 py-8 lg:grid-cols-12">
        {/* Left: Battle Configurator */}
        <section className="space-y-6 lg:col-span-8">
          <div className="rounded-3xl border border-amber-400/20 bg-gradient-to-b from-stone-900/75 to-stone-950/95 p-6 shadow-2xl sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold tracking-[0.2em] text-amber-300/80 uppercase">
                  Single-Player Campaign · Stockfish 19
                </div>
                <h1 className="font-display mt-1 text-2xl font-bold tracking-wide text-stone-50 sm:text-3xl">
                  PREPARE FOR BATTLE
                </h1>
              </div>
              {profile.highest_tier_beaten > 0 && (
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
                  <Flame className="h-3.5 w-3.5 text-amber-300" />
                  Conquered: {AI_TIERS[profile.highest_tier_beaten as AiTier]?.name}
                </div>
              )}
            </div>

            {/* 1. Choose Your Faction */}
            <div className="mb-7">
              <div className="mb-3 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
                1. Choose Your Army
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setPlayerColor("w")}
                  className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                    playerColor === "w"
                      ? "border-amber-400/70 bg-amber-500/15 shadow-[0_0_24px_rgba(245,197,107,0.18)]"
                      : "border-stone-800 bg-stone-900/60 hover:border-stone-700"
                  }`}
                >
                  <img
                    src="/assets/pieces/light/king.png"
                    alt="Radiant Order"
                    className="h-16 w-11 shrink-0 object-contain"
                  />
                  <div>
                    <div className="font-display text-sm font-bold text-amber-200">
                      Radiant Order
                    </div>
                    <div className="text-xs text-stone-400">
                      Play White · First Move
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPlayerColor("b")}
                  className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                    playerColor === "b"
                      ? "border-rose-400/70 bg-rose-500/15 shadow-[0_0_24px_rgba(239,68,85,0.2)]"
                      : "border-stone-800 bg-stone-900/60 hover:border-stone-700"
                  }`}
                >
                  <img
                    src="/assets/pieces/dark/king.png"
                    alt="Obsidian Legion"
                    className="h-16 w-11 shrink-0 object-contain"
                  />
                  <div>
                    <div className="font-display text-sm font-bold text-rose-300">
                      Obsidian Legion
                    </div>
                    <div className="text-xs text-stone-400">
                      Play Black · Counterstrike
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPlayerColor("random")}
                  className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                    playerColor === "random"
                      ? "border-sky-400/70 bg-sky-500/15"
                      : "border-stone-800 bg-stone-900/60 hover:border-stone-700"
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-stone-700 bg-stone-950 text-sky-300">
                    <Shuffle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold text-stone-100">
                      Fate Decides
                    </div>
                    <div className="text-xs text-stone-400">
                      Random Faction
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* 2. AI Difficulty Tier */}
            <div className="mb-7">
              <div className="mb-3 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
                2. Opponent Strength (Stockfish 19 WASM)
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {AI_TIER_LIST.map((t) => {
                  const active = aiTier === t.tier;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      onClick={() => setAiTier(t.tier)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-amber-400/70 bg-amber-500/12 shadow-lg"
                          : "border-stone-800 bg-stone-900/50 hover:border-stone-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-stone-100">
                          Tier {t.tier} · {t.name}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium ${t.badgeColor}`}
                        >
                          {t.eloLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-stone-400">
                        {t.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Select 3D Battlefield */}
            <div className="mb-7">
              <div className="mb-3 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
                3. 3D Battlefield Arena
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {ARENA_LIST.map((arena) => {
                  const active = arenaId === arena.id;
                  return (
                    <button
                      key={arena.id}
                      type="button"
                      onClick={() => setArenaId(arena.id)}
                      className={`relative overflow-hidden rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-amber-400/75 ring-1 ring-amber-400/40"
                          : "border-stone-800 hover:border-stone-700"
                      } bg-gradient-to-br ${arena.badgeGradient}`}
                    >
                      <div className="font-display text-sm font-bold text-stone-100">
                        {arena.name}
                      </div>
                      <p className="mt-1 text-xs text-stone-300/80">
                        {arena.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Duel Cinematics Pacing */}
            <div className="mb-8">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-stone-400 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                4. Capture Duel Cinematics
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {CINEMATIC_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCinematicsMode(opt.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      cinematicsMode === opt.id
                        ? "border-amber-400/65 bg-amber-500/15 text-amber-100"
                        : "border-stone-800 bg-stone-900/60 text-stone-300 hover:border-stone-700"
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] text-stone-400">
                      {opt.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleLaunchBattle}
              disabled={launching}
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 py-4 text-sm font-bold tracking-[0.16em] text-stone-950 uppercase shadow-[0_0_34px_rgba(245,180,65,0.35)] transition hover:brightness-110 disabled:opacity-60"
            >
              {launching ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <Swords className="h-5 w-5" />
                  Launch 3D Battle
                </>
              )}
            </button>
          </div>
        </section>

        {/* Right: Active & Recent Battles */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-3xl border border-stone-800/90 bg-stone-950/80 p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-stone-200 uppercase">
                <History className="h-4 w-4 text-amber-300" />
                Battle Chronicle
              </div>
              <span className="font-mono text-xs text-stone-500">
                {initialMatches.length} saved
              </span>
            </div>

            {initialMatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-800 p-6 text-center text-xs text-stone-500">
                No battles recorded yet. Configure your legion and launch your
                first match!
              </div>
            ) : (
              <div className="space-y-3">
                {initialMatches.map((m) => {
                  const tier = AI_TIERS[m.ai_tier];
                  const arena = ARENA_PRESETS[m.arena_id];
                  const isActive = m.status === "active";
                  return (
                    <Link
                      key={m.id}
                      href={`/play/${m.id}`}
                      className="block rounded-2xl border border-stone-800/90 bg-stone-900/55 p-3.5 transition hover:border-amber-400/45 hover:bg-stone-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={
                              m.player_color === "w"
                                ? "/assets/pieces/light/knight.png"
                                : "/assets/pieces/dark/knight.png"
                            }
                            alt=""
                            className="h-9 w-6 object-contain"
                          />
                          <div>
                            <div className="text-xs font-bold text-stone-100">
                              vs {tier?.name ?? `Tier ${m.ai_tier}`} AI
                            </div>
                            <div className="text-[11px] text-stone-400">
                              {arena?.name ?? m.arena_id} · {m.move_count} moves
                            </div>
                          </div>
                        </div>

                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                            <Play className="h-2.5 w-2.5 fill-current" />
                            Resume
                          </span>
                        ) : m.result === "player_win" ? (
                          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300 uppercase">
                            Victory
                          </span>
                        ) : m.result === "ai_win" ? (
                          <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-300 uppercase">
                            Defeat
                          </span>
                        ) : (
                          <span className="rounded-full border border-stone-700 bg-stone-800 px-2.5 py-1 text-[10px] font-bold text-stone-300 uppercase">
                            Draw
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
