import { create } from "zustand";
import { Chess, type Square } from "chess.js";
import {
  computeCapturedMaterial,
  evaluateGameStatus,
  getBoardPieces,
  getLegalMovesForSquare,
  isPromotionMove,
  toMoveRecord,
  type BoardPiece,
  type GameStatus,
  type MoveRecord,
} from "@/lib/chess/engine";
import { PIECE_SPECS, type AttackArchetype } from "@/lib/assets/piece-manifest";
import { battleAudio } from "@/lib/audio/battle-synth";
import type {
  AiTier,
  ArenaId,
  CinematicsMode,
  PieceColor,
  PieceSymbol,
} from "@/lib/supabase/types";

export type BattlePhase =
  | "IDLE"
  | "SELECTED"
  | "PROMOTING"
  | "MOVING"
  | "DUELING"
  | "AI_THINKING"
  | "GAME_OVER";

export type CameraPreset = "warlord" | "overhead" | "cinematic";

export interface ActiveMotion {
  from: Square;
  to: Square;
  attackerColor: PieceColor;
  attackerType: PieceSymbol;
  defenderColor?: PieceColor;
  defenderType?: PieceSymbol;
  defenderSquare?: Square;
  archetype: AttackArchetype;
  isCapture: boolean;
  isDuel: boolean;
  durationMs: number;
  startedAt: number;
  promotion?: PieceSymbol;
  san: string;
}

export interface PendingPromotion {
  from: Square;
  to: Square;
  color: PieceColor;
}

interface BattleState {
  // Match config
  matchId: string | null;
  mode: "vs_ai" | "local_pvp";
  playerColor: PieceColor;
  aiTier: AiTier;
  arenaId: ArenaId;
  cinematicsMode: CinematicsMode;
  cameraPreset: CameraPreset;
  showPieceBadges: boolean;
  muted: boolean;

  // Live chess state
  fen: string;
  pgn: string;
  turn: PieceColor;
  pieces: BoardPiece[];
  moves: MoveRecord[];
  capturesCount: number;
  status: GameStatus;
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  whiteAdvantage: number;
  evalCp: number | null;
  mateIn: number | null;

  // Interactive UI & animation state
  phase: BattlePhase;
  selectedSquare: Square | null;
  legalTargets: Square[];
  captureTargets: Square[];
  lastMove: { from: Square; to: Square } | null;
  hintMove: { from: Square; to: Square } | null;
  pendingPromotion: PendingPromotion | null;
  activeMotion: ActiveMotion | null;
  boardFlipped: boolean;
  customTermination: string | null;
  customWinner: PieceColor | null;

  // Actions
  startNewGame: (opts: {
    matchId?: string | null;
    mode?: "vs_ai" | "local_pvp";
    playerColor?: PieceColor;
    aiTier?: AiTier;
    arenaId?: ArenaId;
    fen?: string;
    pgn?: string;
    cinematicsMode?: CinematicsMode;
  }) => void;
  selectSquare: (square: Square) => void;
  choosePromotion: (piece: "q" | "r" | "b" | "n") => void;
  cancelPromotion: () => void;
  submitMove: (from: Square, to: Square, promotion?: PieceSymbol) => boolean;
  completeActiveMotion: () => void;
  skipDuel: () => void;
  undoTurn: () => void;
  resignGame: () => void;
  setAiThinking: (thinking: boolean) => void;
  setEvaluation: (evalCp: number | null, mateIn: number | null) => void;
  setHintMove: (hint: { from: Square; to: Square } | null) => void;
  setArenaId: (arenaId: ArenaId) => void;
  setCinematicsMode: (mode: CinematicsMode) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setShowPieceBadges: (show: boolean) => void;
  toggleMute: () => void;
  toggleFlipBoard: () => void;
  setMatchId: (id: string | null) => void;
}

const INITIAL_CHESS = new Chess();

function shouldPlayDuel(
  cinematicsMode: CinematicsMode,
  attacker: PieceSymbol,
  defender: PieceSymbol
): { isDuel: boolean; durationMs: number } {
  if (cinematicsMode === "off") return { isDuel: false, durationMs: 280 };
  if (cinematicsMode === "fast") return { isDuel: true, durationMs: 650 };
  if (cinematicsMode === "major") {
    const isMajor = attacker !== "p" || defender !== "p";
    return isMajor
      ? { isDuel: true, durationMs: 1450 }
      : { isDuel: false, durationMs: 320 };
  }
  return { isDuel: true, durationMs: 1500 };
}

function hydrateFromChess(chess: Chess) {
  const status = evaluateGameStatus(chess);
  const { capturedByWhite, capturedByBlack, whiteAdvantage } =
    computeCapturedMaterial(chess);
  return {
    fen: chess.fen(),
    pgn: chess.pgn(),
    turn: chess.turn() as PieceColor,
    pieces: getBoardPieces(chess),
    status,
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage,
  };
}

export const useBattleStore = create<BattleState>((set, get) => ({
  matchId: null,
  mode: "vs_ai",
  playerColor: "w",
  aiTier: 2,
  arenaId: "obsidian_forge",
  cinematicsMode: "all",
  cameraPreset: "warlord",
  showPieceBadges: false,
  muted: false,

  ...hydrateFromChess(INITIAL_CHESS),
  moves: [],
  capturesCount: 0,
  evalCp: 0,
  mateIn: null,

  phase: "IDLE",
  selectedSquare: null,
  legalTargets: [],
  captureTargets: [],
  lastMove: null,
  hintMove: null,
  pendingPromotion: null,
  activeMotion: null,
  boardFlipped: false,
  customTermination: null,
  customWinner: null,

  startNewGame: (opts) => {
    const chess = new Chess();
    if (opts.pgn) {
      try {
        chess.loadPgn(opts.pgn);
      } catch {
        if (opts.fen) chess.load(opts.fen);
      }
    } else if (opts.fen) {
      chess.load(opts.fen);
    }

    const historyVerbose = chess.history({ verbose: true });
    const replay = new Chess();
    const moves: MoveRecord[] = [];
    let capturesCount = 0;
    historyVerbose.forEach((m, idx) => {
      const applied = replay.move(m);
      if (applied.captured) capturesCount += 1;
      moves.push(toMoveRecord(applied, idx + 1, replay));
    });

    const hydrated = hydrateFromChess(chess);
    const mode = opts.mode ?? "vs_ai";
    const playerColor = opts.playerColor ?? "w";
    const isAiTurn =
      mode === "vs_ai" &&
      !hydrated.status.isGameOver &&
      hydrated.turn !== playerColor;

    set({
      matchId: opts.matchId ?? null,
      mode,
      playerColor,
      aiTier: opts.aiTier ?? get().aiTier,
      arenaId: opts.arenaId ?? get().arenaId,
      cinematicsMode: opts.cinematicsMode ?? get().cinematicsMode,
      ...hydrated,
      moves,
      capturesCount,
      evalCp: 0,
      mateIn: null,
      phase: hydrated.status.isGameOver
        ? "GAME_OVER"
        : isAiTurn
          ? "AI_THINKING"
          : "IDLE",
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
      lastMove:
        moves.length > 0
          ? { from: moves[moves.length - 1].from, to: moves[moves.length - 1].to }
          : null,
      hintMove: null,
      pendingPromotion: null,
      activeMotion: null,
      boardFlipped: playerColor === "b",
      customTermination: null,
      customWinner: null,
    });
  },

  selectSquare: (square) => {
    const state = get();
    if (
      state.phase === "MOVING" ||
      state.phase === "DUELING" ||
      state.phase === "AI_THINKING" ||
      state.phase === "GAME_OVER" ||
      state.phase === "PROMOTING"
    ) {
      return;
    }

    // In vs_ai mode, only allow human to move their own side
    if (state.mode === "vs_ai" && state.turn !== state.playerColor) {
      return;
    }

    const chess = new Chess(state.fen);

    // If a piece is already selected and clicked square is a legal target, execute move
    if (state.selectedSquare && state.legalTargets.includes(square)) {
      if (isPromotionMove(chess, state.selectedSquare, square)) {
        set({
          phase: "PROMOTING",
          pendingPromotion: {
            from: state.selectedSquare,
            to: square,
            color: state.turn,
          },
        });
        return;
      }
      state.submitMove(state.selectedSquare, square);
      return;
    }

    // Otherwise check if clicked square has a friendly piece
    const clickedPiece = chess.get(square);
    if (clickedPiece && clickedPiece.color === state.turn) {
      const legalMoves = getLegalMovesForSquare(chess, square);
      const legalTargets = Array.from(new Set(legalMoves.map((m) => m.to)));
      const captureTargets = Array.from(
        new Set(legalMoves.filter((m) => m.captured).map((m) => m.to))
      );
      battleAudio.playSelect();
      set({
        phase: "SELECTED",
        selectedSquare: square,
        legalTargets,
        captureTargets,
      });
      return;
    }

    // Clear selection
    set({
      phase: "IDLE",
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
    });
  },

  choosePromotion: (piece) => {
    const { pendingPromotion, submitMove } = get();
    if (!pendingPromotion) return;
    set({ pendingPromotion: null });
    submitMove(pendingPromotion.from, pendingPromotion.to, piece);
  },

  cancelPromotion: () => {
    set({
      phase: "IDLE",
      pendingPromotion: null,
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
    });
  },

  submitMove: (from, to, promotion) => {
    const state = get();
    const chess = new Chess(state.fen);

    let previewMove;
    try {
      previewMove = chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!previewMove) return false;

    const attackerColor = previewMove.color as PieceColor;
    const attackerType = previewMove.piece as PieceSymbol;
    const capturedType = previewMove.captured as PieceSymbol | undefined;
    const isCapture = Boolean(capturedType);

    let defenderSquare: Square | undefined;
    if (isCapture) {
      if (previewMove.isEnPassant()) {
        const rank = attackerColor === "w" ? Number(to[1]) - 1 : Number(to[1]) + 1;
        defenderSquare = `${to[0]}${rank}` as Square;
      } else {
        defenderSquare = to;
      }
    }

    const duelDecision = isCapture
      ? shouldPlayDuel(state.cinematicsMode, attackerType, capturedType!)
      : { isDuel: false, durationMs: 280 };

    const activeMotion: ActiveMotion = {
      from,
      to,
      attackerColor,
      attackerType,
      defenderColor: isCapture
        ? attackerColor === "w"
          ? "b"
          : "w"
        : undefined,
      defenderType: capturedType,
      defenderSquare,
      archetype: PIECE_SPECS[attackerType].attackArchetype,
      isCapture,
      isDuel: duelDecision.isDuel,
      durationMs: duelDecision.durationMs,
      startedAt: performance.now(),
      promotion,
      san: previewMove.san,
    };

    if (!duelDecision.isDuel) {
      battleAudio.playMove(
        previewMove.isKingsideCastle() || previewMove.isQueensideCastle()
      );
    }

    set({
      phase: duelDecision.isDuel ? "DUELING" : "MOVING",
      activeMotion,
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
      hintMove: null,
    });
    return true;
  },

  completeActiveMotion: () => {
    const state = get();
    const motion = state.activeMotion;
    if (!motion) return;

    const chess = new Chess();
    if (state.pgn) {
      try {
        chess.loadPgn(state.pgn);
      } catch {
        chess.load(state.fen);
      }
    } else {
      chess.load(state.fen);
    }

    let applied;
    try {
      applied = chess.move({
        from: motion.from,
        to: motion.to,
        promotion: motion.promotion,
      });
    } catch {
      set({ activeMotion: null, phase: "IDLE" });
      return;
    }

    const record = toMoveRecord(applied, state.moves.length + 1, chess);
    const hydrated = hydrateFromChess(chess);
    const nextMoves = [...state.moves, record];
    const nextCaptures = state.capturesCount + (applied.captured ? 1 : 0);

    if (hydrated.status.isGameOver) {
      battleAudio.playGameOver(
        hydrated.status.winner === state.playerColor
      );
    } else if (hydrated.status.isCheck) {
      battleAudio.playCheck();
    }

    const nextIsAi =
      state.mode === "vs_ai" &&
      !hydrated.status.isGameOver &&
      hydrated.turn !== state.playerColor;

    set({
      ...hydrated,
      moves: nextMoves,
      capturesCount: nextCaptures,
      lastMove: { from: motion.from, to: motion.to },
      activeMotion: null,
      phase: hydrated.status.isGameOver
        ? "GAME_OVER"
        : nextIsAi
          ? "AI_THINKING"
          : "IDLE",
    });
  },

  skipDuel: () => {
    const state = get();
    if (state.phase === "DUELING" || state.phase === "MOVING") {
      state.completeActiveMotion();
    }
  },

  undoTurn: () => {
    const state = get();
    if (state.phase === "MOVING" || state.phase === "DUELING") return;
    if (state.moves.length === 0) return;

    const chess = new Chess();
    if (state.pgn) {
      try {
        chess.loadPgn(state.pgn);
      } catch {
        return;
      }
    } else {
      return;
    }

    // In vs_ai mode, undo both AI reply and player move so it's the player's turn again
    let pops = 1;
    if (
      state.mode === "vs_ai" &&
      state.turn === state.playerColor &&
      state.moves.length >= 2
    ) {
      pops = 2;
    }

    for (let i = 0; i < pops; i++) {
      chess.undo();
    }

    const nextMoves = state.moves.slice(0, Math.max(0, state.moves.length - pops));
    const hydrated = hydrateFromChess(chess);
    const nextCaptures = nextMoves.filter((m) => Boolean(m.captured)).length;

    set({
      ...hydrated,
      moves: nextMoves,
      capturesCount: nextCaptures,
      lastMove:
        nextMoves.length > 0
          ? {
              from: nextMoves[nextMoves.length - 1].from,
              to: nextMoves[nextMoves.length - 1].to,
            }
          : null,
      phase: "IDLE",
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
      hintMove: null,
      customTermination: null,
      customWinner: null,
    });
  },

  resignGame: () => {
    const state = get();
    if (state.phase === "GAME_OVER") return;
    const winner: PieceColor =
      state.mode === "vs_ai"
        ? state.playerColor === "w"
          ? "b"
          : "w"
        : state.turn === "w"
          ? "b"
          : "w";
    battleAudio.playGameOver(false);
    set({
      phase: "GAME_OVER",
      activeMotion: null,
      selectedSquare: null,
      legalTargets: [],
      captureTargets: [],
      customTermination: "resignation",
      customWinner: winner,
    });
  },

  setAiThinking: (thinking) => {
    set((s) => ({
      phase: thinking
        ? "AI_THINKING"
        : s.phase === "AI_THINKING"
          ? "IDLE"
          : s.phase,
    }));
  },

  setEvaluation: (evalCp, mateIn) => set({ evalCp, mateIn }),
  setHintMove: (hintMove) => set({ hintMove }),
  setArenaId: (arenaId) => set({ arenaId }),
  setCinematicsMode: (cinematicsMode) => set({ cinematicsMode }),
  setCameraPreset: (cameraPreset) => set({ cameraPreset }),
  setShowPieceBadges: (showPieceBadges) => set({ showPieceBadges }),
  toggleMute: () =>
    set((s) => {
      const next = !s.muted;
      battleAudio.setMuted(next);
      return { muted: next };
    }),
  toggleFlipBoard: () => set((s) => ({ boardFlipped: !s.boardFlipped })),
  setMatchId: (matchId) => set({ matchId }),
}));
