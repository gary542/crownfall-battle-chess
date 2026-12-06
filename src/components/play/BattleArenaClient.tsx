"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Square } from "chess.js";
import { BattleCanvas } from "@/components/arena/BattleCanvas";
import { AI_TIERS } from "@/lib/chess/ai-tiers";
import { ARENA_LIST } from "@/lib/arenas/arena-presets";
import {
  FACTIONS,
  getPieceTextureUrl,
  PIECE_SPECS,
} from "@/lib/assets/piece-manifest";
import { StockfishClient } from "@/lib/chess/stockfish-client";
import { useBattleStore, type CameraPreset } from "@/store/useBattleStore";
import type {
  CinematicsMode,
  MatchRow,
  PieceColor,
  PieceSymbol,
} from "@/lib/supabase/types";
import {
  ArrowLeft,
  Camera,
  Cpu,
  Eye,
  Flag,
  Lightbulb,
  Loader2,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";

interface BattleArenaClientProps {
  match: MatchRow;
  playerName: string;
  initialCinematics: CinematicsMode;
}

const PROMOTION_PIECES: ("q" | "r" | "b" | "n")[] = ["q", "r", "b", "n"];

export function BattleArenaClient({
  match,
  playerName,
  initialCinematics,
}: BattleArenaClientProps) {
  const router = useRouter();
  const engineRef = useRef<StockfishClient | null>(null);
  const lastSavedMoveCountRef = useRef<number>(match.move_count);
  const completionSavedRef = useRef<boolean>(match.status === "completed");
  const moveLogRef = useRef<HTMLDivElement>(null);

  const [hintLoading, setHintLoading] = useState(false);
  const [rematchLoading, setRematchLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const startNewGame = useBattleStore((s) => s.startNewGame);
  const fen = useBattleStore((s) => s.fen);
  const pgn = useBattleStore((s) => s.pgn);
  const turn = useBattleStore((s) => s.turn);
  const phase = useBattleStore((s) => s.phase);
  const moves = useBattleStore((s) => s.moves);
  const capturesCount = useBattleStore((s) => s.capturesCount);
  const status = useBattleStore((s) => s.status);
  const customWinner = useBattleStore((s) => s.customWinner);
  const customTermination = useBattleStore((s) => s.customTermination);
  const playerColor = useBattleStore((s) => s.playerColor);
  const aiTier = useBattleStore((s) => s.aiTier);
  const arenaId = useBattleStore((s) => s.arenaId);
  const cinematicsMode = useBattleStore((s) => s.cinematicsMode);
  const cameraPreset = useBattleStore((s) => s.cameraPreset);
  const showPieceBadges = useBattleStore((s) => s.showPieceBadges);
  const muted = useBattleStore((s) => s.muted);
  const capturedByWhite = useBattleStore((s) => s.capturedByWhite);
  const capturedByBlack = useBattleStore((s) => s.capturedByBlack);
  const whiteAdvantage = useBattleStore((s) => s.whiteAdvantage);
  const evalCp = useBattleStore((s) => s.evalCp);
  const mateIn = useBattleStore((s) => s.mateIn);
  const pendingPromotion = useBattleStore((s) => s.pendingPromotion);

  const submitMove = useBattleStore((s) => s.submitMove);
  const choosePromotion = useBattleStore((s) => s.choosePromotion);
  const cancelPromotion = useBattleStore((s) => s.cancelPromotion);
  const setEvaluation = useBattleStore((s) => s.setEvaluation);
  const setHintMove = useBattleStore((s) => s.setHintMove);
  const setArenaId = useBattleStore((s) => s.setArenaId);
  const setCinematicsMode = useBattleStore((s) => s.setCinematicsMode);
  const setCameraPreset = useBattleStore((s) => s.setCameraPreset);
  const setShowPieceBadges = useBattleStore((s) => s.setShowPieceBadges);
  const toggleMute = useBattleStore((s) => s.toggleMute);
  const toggleFlipBoard = useBattleStore((s) => s.toggleFlipBoard);
  const undoTurn = useBattleStore((s) => s.undoTurn);
  const resignGame = useBattleStore((s) => s.resignGame);

  // Hydrate Zustand match state once per match.id
  useEffect(() => {
    lastSavedMoveCountRef.current = match.move_count;
    completionSavedRef.current = match.status === "completed";
    startNewGame({
      matchId: match.id,
      mode: match.mode,
      playerColor: match.player_color,
      aiTier: match.ai_tier,
      arenaId: match.arena_id,
      fen: match.fen,
      pgn: match.pgn,
      cinematicsMode: initialCinematics,
    });
  }, [match.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Boot Stockfish 19 Web Worker
  useEffect(() => {
    const client = new StockfishClient();
    engineRef.current = client;
    client.init();
    return () => {
      client.terminate();
      engineRef.current = null;
    };
  }, []);

  // Trigger AI move whenever phase === "AI_THINKING"
  useEffect(() => {
    if (phase !== "AI_THINKING") return;
    let cancelled = false;

    const runAi = async () => {
      const client = engineRef.current;
      if (!client) return;
      const result = await client.findBestMove(fen, aiTier);
      if (cancelled) return;

      // Normalize evaluation from White's perspective
      if (result.evalCp !== null) {
        const whiteCp = turn === "w" ? result.evalCp : -result.evalCp;
        setEvaluation(whiteCp, null);
      } else if (result.mateIn !== null) {
        const whiteMate = turn === "w" ? result.mateIn : -result.mateIn;
        setEvaluation(null, whiteMate);
      }

      if (result.uci && result.uci.length >= 4) {
        const from = result.uci.slice(0, 2) as Square;
        const to = result.uci.slice(2, 4) as Square;
        const promo = (result.uci[4] as PieceSymbol | undefined) ?? undefined;
        submitMove(from, to, promo);
      }
    };

    runAi();
    return () => {
      cancelled = true;
    };
  }, [phase, fen, aiTier, turn, submitMove, setEvaluation]);

  // Auto-scroll move log
  useEffect(() => {
    if (moveLogRef.current) {
      moveLogRef.current.scrollTop = moveLogRef.current.scrollHeight;
    }
  }, [moves.length]);

  // Persist progress & completion to Supabase
  useEffect(() => {
    const isOver = phase === "GAME_OVER";
    if (moves.length === lastSavedMoveCountRef.current && (!isOver || completionSavedRef.current)) {
      return;
    }

    lastSavedMoveCountRef.current = moves.length;

    const winner = customWinner ?? status.winner;
    const termination = customTermination ?? status.termination;
    let result: "player_win" | "ai_win" | "draw" | null = null;
    if (isOver) {
      completionSavedRef.current = true;
      if (winner === playerColor) result = "player_win";
      else if (winner && winner !== playerColor) result = "ai_win";
      else result = "draw";
    }

    fetch(`/api/matches/${match.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fen,
        pgn,
        move_count: moves.length,
        captures_count: capturesCount,
        arena_id: arenaId,
        status: isOver ? "completed" : "active",
        result,
        termination,
      }),
    }).catch(() => {});
  }, [
    moves.length,
    phase,
    fen,
    pgn,
    capturesCount,
    arenaId,
    match.id,
    playerColor,
    status.winner,
    status.termination,
    customWinner,
    customTermination,
  ]);

  async function handleRequestHint() {
    if (phase !== "IDLE" && phase !== "SELECTED") return;
    if (turn !== playerColor || hintLoading) return;
    setHintLoading(true);
    try {
      const client = engineRef.current;
      if (!client) return;
      const res = await client.findBestMove(fen, 3);
      if (res.uci && res.uci.length >= 4) {
        setHintMove({
          from: res.uci.slice(0, 2) as Square,
          to: res.uci.slice(2, 4) as Square,
        });
      }
    } finally {
      setHintLoading(false);
    }
  }

  async function handleRematch() {
    setRematchLoading(true);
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
      const json = (await res.json()) as { match?: MatchRow };
      if (json.match) {
        router.push(`/play/${json.match.id}?cinematics=${cinematicsMode}`);
      }
    } finally {
      setRematchLoading(false);
    }
  }

  // Group SAN moves into full-turn rows
  const moveRows = useMemo(() => {
    const rows: { num: number; white?: typeof moves[number]; black?: typeof moves[number] }[] = [];
    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        num: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return rows;
  }, [moves]);

  // White eval bar fill percentage (5%..95%)
  const whiteEvalPct = useMemo(() => {
    if (mateIn !== null) return mateIn > 0 ? 96 : 4;
    if (evalCp === null) return 50;
    const clamped = Math.max(-700, Math.min(700, evalCp));
    return Math.round(50 + (clamped / 700) * 44);
  }, [evalCp, mateIn]);

  const evalLabel = useMemo(() => {
    if (mateIn !== null) return `M${Math.abs(mateIn)}`;
    if (evalCp === null) return "0.0";
    const pawns = (evalCp / 100).toFixed(1);
    return evalCp > 0 ? `+${pawns}` : pawns;
  }, [evalCp, mateIn]);

  const aiColor: PieceColor = playerColor === "w" ? "b" : "w";
  const aiSpec = AI_TIERS[aiTier];
  const playerFaction = FACTIONS[playerColor];
  const aiFaction = FACTIONS[aiColor];

  const finalWinner = customWinner ?? status.winner;
  const finalTermination = customTermination ?? status.termination;
  const playerWon = finalWinner === playerColor;
  const isDraw = phase === "GAME_OVER" && !finalWinner;

  const playerCaptures = playerColor === "w" ? capturedByWhite : capturedByBlack;
  const aiCaptures = aiColor === "w" ? capturedByWhite : capturedByBlack;
  const playerMatLead = playerColor === "w" ? whiteAdvantage : -whiteAdvantage;

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#09080a] text-stone-100">
      {/* Main 3D Battlefield Viewport — never obstructed by the tactical sidebar on desktop */}
      <div className="relative h-full min-w-0 flex-1">
        <BattleCanvas />

        {/* Top Floating Command Bar */}
        <header className="pointer-events-none absolute top-0 right-0 left-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/lobby"
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-950/80 px-3 py-2 text-xs font-semibold text-stone-200 backdrop-blur-md transition hover:border-amber-400/50 hover:text-amber-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            War Room
          </Link>

          {/* Arena Quick-Switcher */}
          <div className="hidden items-center rounded-xl border border-stone-800 bg-stone-950/80 p-1 backdrop-blur-md md:flex">
            {ARENA_LIST.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setArenaId(a.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  arenaId === a.id
                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                {a.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Turn / Check Banner */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-stone-700/80 bg-stone-950/85 px-4 py-1.5 backdrop-blur-md">
          {phase === "AI_THINKING" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
              <span className="text-xs font-semibold text-amber-200">
                {aiSpec.name} AI is plotting...
              </span>
            </>
          ) : status.isCheck && phase !== "GAME_OVER" ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5 animate-pulse text-rose-400" />
              <span className="text-xs font-bold tracking-wider text-rose-300 uppercase">
                Check! · {turn === playerColor ? "Your Move" : `${aiSpec.name}'s Move`}
              </span>
            </>
          ) : (
            <>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  turn === "w" ? "bg-amber-300 shadow-[0_0_8px_#ffd578]" : "bg-rose-500 shadow-[0_0_8px_#ff3850]"
                }`}
              />
              <span className="text-xs font-semibold text-stone-200">
                {turn === playerColor
                  ? `Your Turn (${playerFaction.name})`
                  : `${aiSpec.name} (${aiFaction.name})`}
              </span>
            </>
          )}
        </div>

        {/* Camera / Cinematics / Audio Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {/* Camera presets */}
          <div className="hidden items-center rounded-xl border border-stone-800 bg-stone-950/80 p-1 backdrop-blur-md sm:flex">
            {(["warlord", "overhead", "cinematic"] as CameraPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCameraPreset(p)}
                title={`Camera: ${p}`}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium capitalize transition ${
                  cameraPreset === p
                    ? "bg-amber-500/20 text-amber-200"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setCinematicsMode(
                cinematicsMode === "all"
                  ? "major"
                  : cinematicsMode === "major"
                    ? "fast"
                    : cinematicsMode === "fast"
                      ? "off"
                      : "all"
              )
            }
            title="Cycle Duel Cinematics Pacing"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-800 bg-stone-950/80 px-2.5 py-2 text-[11px] font-semibold text-amber-200 backdrop-blur-md hover:border-amber-400/40"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden capitalize sm:inline">{cinematicsMode}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPieceBadges(!showPieceBadges)}
            title="Toggle Piece Icon Badges"
            className={`rounded-xl border p-2 backdrop-blur-md transition ${
              showPieceBadges
                ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                : "border-stone-800 bg-stone-950/80 text-stone-400 hover:text-stone-200"
            }`}
          >
            <Eye className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleFlipBoard}
            title="Flip Camera Perspective"
            className="rounded-xl border border-stone-800 bg-stone-950/80 p-2 text-stone-300 backdrop-blur-md hover:border-amber-400/40 hover:text-amber-200"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            title={muted ? "Unmute Battle SFX" : "Mute Battle SFX"}
            className="rounded-xl border border-stone-800 bg-stone-950/80 p-2 text-stone-300 backdrop-blur-md hover:border-amber-400/40 hover:text-amber-200"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title="Toggle Tactical Panel"
            className="rounded-xl border border-stone-800 bg-stone-950/80 p-2 text-stone-300 backdrop-blur-md hover:border-amber-400/40 lg:hidden"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Left Edge Stockfish Advantage Bar */}
      <div className="pointer-events-none absolute top-1/2 left-3 z-20 hidden -translate-y-1/2 flex-col items-center gap-1.5 sm:flex">
        <span className="font-mono text-[10px] font-semibold text-stone-400">
          {evalLabel}
        </span>
        <div className="relative h-64 w-2.5 overflow-hidden rounded-full border border-stone-700/80 bg-rose-950/90 shadow-lg">
          <div
            className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-amber-300 to-yellow-100 transition-all duration-500"
            style={{ height: `${whiteEvalPct}%` }}
          />
        </div>
        <span className="text-[9px] tracking-widest text-stone-500 uppercase">
          Eval
        </span>
      </div>
      </div>

      {/* Right Tactical War Panel (docked beside 3D viewport on lg+, floating drawer on mobile) */}
      {sidebarOpen && (
        <aside className="fixed top-16 right-3 bottom-4 z-20 flex w-72 flex-col gap-3 lg:static lg:h-full lg:w-80 lg:shrink-0 lg:border-l lg:border-stone-800/90 lg:bg-stone-950/95 lg:p-3.5">
          {/* AI Opponent Plaque */}
          <div className="rounded-2xl border border-stone-800/90 bg-stone-950/85 p-3.5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/15 text-rose-300">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-stone-100">
                    {aiSpec.name} AI
                  </div>
                  <div className="text-[10px] text-stone-400">
                    {aiFaction.name} · {aiSpec.eloLabel}
                  </div>
                </div>
              </div>
              {playerMatLead < 0 && (
                <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-rose-300">
                  +{Math.abs(playerMatLead)}
                </span>
              )}
            </div>
            {aiCaptures.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1 border-t border-stone-800/80 pt-2">
                {aiCaptures.map((sym, idx) => (
                  <img
                    key={`${sym}-${idx}`}
                    src={getPieceTextureUrl(playerColor, sym)}
                    alt={PIECE_SPECS[sym].name}
                    className="h-7 w-4 object-contain opacity-85"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Scrollable SAN Battle Log */}
          <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-stone-800/90 bg-stone-950/85 p-3.5 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
              <span>Battle Log</span>
              <span className="font-mono text-stone-500">
                {moves.length} ply · {capturesCount} duels
              </span>
            </div>

            <div
              ref={moveLogRef}
              className="flex-1 space-y-1 overflow-y-auto pr-1 font-mono text-xs"
            >
              {moveRows.length === 0 ? (
                <div className="py-8 text-center font-sans text-xs text-stone-500">
                  Click any of your warriors to view glowing legal moves.
                </div>
              ) : (
                moveRows.map((row) => (
                  <div
                    key={row.num}
                    className="grid grid-cols-[28px_1fr_1fr] items-center rounded-lg px-2 py-1 odd:bg-stone-900/50"
                  >
                    <span className="text-stone-500">{row.num}.</span>
                    <span className="flex items-center gap-1 text-amber-100">
                      {row.white?.san}
                      {row.white?.captured && (
                        <Swords className="h-3 w-3 text-amber-400" />
                      )}
                    </span>
                    <span className="flex items-center gap-1 text-rose-200">
                      {row.black?.san ?? ""}
                      {row.black?.captured && (
                        <Swords className="h-3 w-3 text-rose-400" />
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Tactical Actions */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-stone-800/80 pt-3">
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={
                  hintLoading ||
                  turn !== playerColor ||
                  (phase !== "IDLE" && phase !== "SELECTED")
                }
                className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 bg-stone-900/80 py-2 text-[10px] font-semibold text-emerald-300 transition hover:border-emerald-500/40 disabled:opacity-40"
              >
                {hintLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Lightbulb className="h-3.5 w-3.5" />
                )}
                Hint
              </button>

              <button
                type="button"
                onClick={undoTurn}
                disabled={
                  moves.length === 0 ||
                  phase === "MOVING" ||
                  phase === "DUELING" ||
                  phase === "AI_THINKING"
                }
                className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 bg-stone-900/80 py-2 text-[10px] font-semibold text-stone-200 transition hover:border-amber-400/40 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>

              <button
                type="button"
                onClick={resignGame}
                disabled={phase === "GAME_OVER"}
                className="flex flex-col items-center gap-1 rounded-xl border border-stone-800 bg-stone-900/80 py-2 text-[10px] font-semibold text-rose-300 transition hover:border-rose-500/40 disabled:opacity-40"
              >
                <Flag className="h-3.5 w-3.5" />
                Resign
              </button>
            </div>
          </div>

          {/* Player Plaque */}
          <div className="rounded-2xl border border-amber-400/25 bg-stone-950/85 p-3.5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={getPieceTextureUrl(playerColor, "k")}
                  alt={playerFaction.name}
                  className="h-10 w-6 object-contain"
                />
                <div>
                  <div className="text-xs font-bold text-stone-100">
                    {playerName}
                  </div>
                  <div className="text-[10px] text-amber-300/80">
                    {playerFaction.name}
                  </div>
                </div>
              </div>
              {playerMatLead > 0 && (
                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                  +{playerMatLead}
                </span>
              )}
            </div>
            {playerCaptures.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1 border-t border-stone-800/80 pt-2">
                {playerCaptures.map((sym, idx) => (
                  <img
                    key={`${sym}-${idx}`}
                    src={getPieceTextureUrl(aiColor, sym)}
                    alt={PIECE_SPECS[sym].name}
                    className="h-7 w-4 object-contain opacity-90"
                  />
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Pawn Promotion Picker Modal (showcasing your custom piece sprites!) */}
      {pendingPromotion && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/40 bg-stone-950 p-6 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold tracking-wider text-amber-200 uppercase">
              Ascend Your Champion
            </h2>
            <p className="mt-1 text-xs text-stone-400">
              Choose which warrior replaces your promoted pawn on{" "}
              <span className="font-mono font-bold text-stone-200">
                {pendingPromotion.to.toUpperCase()}
              </span>
            </p>
            <div className="mt-5 grid grid-cols-4 gap-3">
              {PROMOTION_PIECES.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => choosePromotion(sym)}
                  className="group flex flex-col items-center rounded-2xl border border-stone-800 bg-stone-900/80 p-3 transition hover:border-amber-400/70 hover:bg-amber-500/10"
                >
                  <img
                    src={getPieceTextureUrl(pendingPromotion.color, sym)}
                    alt={PIECE_SPECS[sym].name}
                    className="h-24 w-auto object-contain transition group-hover:scale-110"
                  />
                  <span className="mt-2 text-[11px] font-bold text-stone-200">
                    {PIECE_SPECS[sym].slug.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={cancelPromotion}
              className="mt-4 text-xs text-stone-400 hover:text-stone-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Checkmate / Game Over Victory Banner */}
      {phase === "GAME_OVER" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-stone-950/95 p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            <div
              className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border ${
                playerWon
                  ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                  : isDraw
                    ? "border-stone-600 bg-stone-800 text-stone-300"
                    : "border-rose-500/50 bg-rose-500/20 text-rose-300"
              }`}
            >
              <Trophy className="h-7 w-7" />
            </div>

            <div className="text-xs font-semibold tracking-[0.24em] text-amber-300/80 uppercase">
              {(finalTermination ?? "battle_ended").replace(/_/g, " ")}
            </div>
            <h2 className="font-display mt-1 text-3xl font-bold tracking-wide text-stone-50">
              {playerWon
                ? "VICTORY"
                : isDraw
                  ? "STALEMATE · DRAW"
                  : "DEFEAT"}
            </h2>
            <p className="mt-2 text-sm text-stone-400">
              {playerWon
                ? `You defeated ${aiSpec.name} AI (${aiSpec.eloLabel}) in ${moves.length} ply with ${capturesCount} combat duels.`
                : isDraw
                  ? `Honors shared against ${aiSpec.name} AI after ${moves.length} ply.`
                  : `${aiSpec.name} AI claimed the battlefield after ${moves.length} ply.`}
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleRematch}
                disabled={rematchLoading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 py-3 text-xs font-bold tracking-wider text-stone-950 uppercase transition hover:brightness-110 disabled:opacity-60"
              >
                {rematchLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Rematch
                  </>
                )}
              </button>
              <Link
                href="/lobby"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 py-3 text-xs font-semibold tracking-wider text-stone-200 uppercase transition hover:border-amber-400/50"
              >
                War Room
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
