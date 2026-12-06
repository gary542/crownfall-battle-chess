import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  computeCapturedMaterial,
  coordsToSquare,
  evaluateGameStatus,
  getBoardPieces,
  isLightSquare,
  isPromotionMove,
  squareToCoords,
} from "@/lib/chess/engine";

describe("chess engine utilities", () => {
  it("maps board squares to centered 3D coordinates accurately", () => {
    expect(squareToCoords("a1")).toEqual({
      fileIndex: 0,
      rankIndex: 0,
      x: -3.5,
      z: 3.5,
    });
    expect(squareToCoords("h8")).toEqual({
      fileIndex: 7,
      rankIndex: 7,
      x: 3.5,
      z: -3.5,
    });
    expect(coordsToSquare(4, 3)).toBe("e4");
  });

  it("identifies light and dark squares correctly (a1 is dark, h1 is light)", () => {
    expect(isLightSquare("a1")).toBe(false);
    expect(isLightSquare("h1")).toBe(true);
    expect(isLightSquare("a8")).toBe(true);
    expect(isLightSquare("h8")).toBe(false);
  });

  it("returns all 32 starting pieces and zero material advantage", () => {
    const chess = new Chess();
    expect(getBoardPieces(chess)).toHaveLength(32);
    const mat = computeCapturedMaterial(chess);
    expect(mat.capturedByWhite).toEqual([]);
    expect(mat.capturedByBlack).toEqual([]);
    expect(mat.whiteAdvantage).toBe(0);
  });

  it("detects Scholar's Mate checkmate and checked king square", () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("e5");
    chess.move("Bc4");
    chess.move("Nc6");
    chess.move("Qh5");
    chess.move("Nf6");
    chess.move("Qxf7#");

    const status = evaluateGameStatus(chess);
    expect(status.isGameOver).toBe(true);
    expect(status.isCheckmate).toBe(true);
    expect(status.winner).toBe("w");
    expect(status.termination).toBe("checkmate");
    expect(status.checkedKingSquare).toBe("e8");
  });

  it("detects pawn promotion squares accurately", () => {
    const chess = new Chess("8/4P3/8/8/8/8/k7/4K3 w - - 0 1");
    expect(isPromotionMove(chess, "e7", "e8")).toBe(true);
    expect(isPromotionMove(chess, "e1", "d1")).toBe(false);
  });
});
