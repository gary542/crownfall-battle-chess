import { Chess, type Move, type Square } from "chess.js";
import { PIECE_SPECS } from "@/lib/assets/piece-manifest";
import type { PieceColor, PieceSymbol } from "@/lib/supabase/types";

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
export const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export interface BoardPiece {
  id: string;
  square: Square;
  type: PieceSymbol;
  color: PieceColor;
}

export interface MoveRecord {
  ply: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: PieceColor;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  isCheck: boolean;
  isCheckmate: boolean;
  isCastling: boolean;
  isEnPassant: boolean;
  fenAfter: string;
}

export interface GameStatus {
  isGameOver: boolean;
  isCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  winner: PieceColor | null;
  termination:
    | "checkmate"
    | "stalemate"
    | "threefold_repetition"
    | "insufficient_material"
    | "fifty_move_rule"
    | "draw"
    | null;
  checkedKingSquare: Square | null;
}

export function squareToCoords(square: Square): {
  fileIndex: number;
  rankIndex: number;
  x: number;
  z: number;
} {
  const fileIndex = square.charCodeAt(0) - 97; // 0..7 (a..h)
  const rankIndex = Number(square[1]) - 1; // 0..7 (1..8)
  // Center of 8x8 board at (0, 0). Rank 1 (White) at +Z, Rank 8 (Black) at -Z.
  const x = fileIndex - 3.5;
  const z = 3.5 - rankIndex;
  return { fileIndex, rankIndex, x, z };
}

export function coordsToSquare(fileIndex: number, rankIndex: number): Square {
  return `${FILES[fileIndex]}${RANKS[rankIndex]}` as Square;
}

export function isLightSquare(square: Square): boolean {
  const { fileIndex, rankIndex } = squareToCoords(square);
  return (fileIndex + rankIndex) % 2 === 1;
}

export function getBoardPieces(chess: Chess): BoardPiece[] {
  const board = chess.board();
  const pieces: BoardPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell) {
        pieces.push({
          id: `${cell.color}_${cell.type}_${cell.square}`,
          square: cell.square,
          type: cell.type as PieceSymbol,
          color: cell.color as PieceColor,
        });
      }
    }
  }
  return pieces;
}

export function getLegalMovesForSquare(chess: Chess, square: Square): Move[] {
  return chess.moves({ square, verbose: true });
}

export function isPromotionMove(
  chess: Chess,
  from: Square,
  to: Square
): boolean {
  const moves = chess.moves({ square: from, verbose: true });
  return moves.some((m) => m.to === to && Boolean(m.promotion));
}

export function evaluateGameStatus(chess: Chess): GameStatus {
  const isCheck = chess.inCheck();
  const isCheckmate = chess.isCheckmate();
  const isStalemate = chess.isStalemate();
  const isDraw = chess.isDraw();
  const isGameOver = chess.isGameOver();

  let winner: PieceColor | null = null;
  let termination: GameStatus["termination"] = null;

  if (isCheckmate) {
    winner = chess.turn() === "w" ? "b" : "w";
    termination = "checkmate";
  } else if (isStalemate) {
    termination = "stalemate";
  } else if (chess.isThreefoldRepetition()) {
    termination = "threefold_repetition";
  } else if (chess.isInsufficientMaterial()) {
    termination = "insufficient_material";
  } else if (chess.isDrawByFiftyMoves()) {
    termination = "fifty_move_rule";
  } else if (isDraw) {
    termination = "draw";
  }

  let checkedKingSquare: Square | null = null;
  if (isCheck) {
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === turn) {
          checkedKingSquare = cell.square;
        }
      }
    }
  }

  return {
    isGameOver,
    isCheck,
    isCheckmate,
    isStalemate,
    isDraw,
    winner,
    termination,
    checkedKingSquare,
  };
}

export function computeCapturedMaterial(chess: Chess): {
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  whiteAdvantage: number;
} {
  const startingCounts: Record<PieceSymbol, number> = {
    p: 8,
    n: 2,
    b: 2,
    r: 2,
    q: 1,
    k: 1,
  };

  const currentWhite: Record<PieceSymbol, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };
  const currentBlack: Record<PieceSymbol, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
    k: 0,
  };

  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      if (cell.color === "w") currentWhite[cell.type as PieceSymbol] += 1;
      else currentBlack[cell.type as PieceSymbol] += 1;
    }
  }

  const order: PieceSymbol[] = ["q", "r", "b", "n", "p"];
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];

  for (const sym of order) {
    const missingBlack = Math.max(0, startingCounts[sym] - currentBlack[sym]);
    const missingWhite = Math.max(0, startingCounts[sym] - currentWhite[sym]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(sym);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(sym);
  }

  const scoreOf = (counts: Record<PieceSymbol, number>) =>
    order.reduce((sum, s) => sum + counts[s] * PIECE_SPECS[s].materialValue, 0);

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: scoreOf(currentWhite) - scoreOf(currentBlack),
  };
}

export function toMoveRecord(move: Move, ply: number, chessAfter: Chess): MoveRecord {
  return {
    ply,
    san: move.san,
    uci: `${move.from}${move.to}${move.promotion ?? ""}`,
    from: move.from,
    to: move.to,
    color: move.color as PieceColor,
    piece: move.piece as PieceSymbol,
    captured: move.captured as PieceSymbol | undefined,
    promotion: move.promotion as PieceSymbol | undefined,
    isCheck: chessAfter.inCheck(),
    isCheckmate: chessAfter.isCheckmate(),
    isCastling: move.isKingsideCastle() || move.isQueensideCastle(),
    isEnPassant: move.isEnPassant(),
    fenAfter: chessAfter.fen(),
  };
}
