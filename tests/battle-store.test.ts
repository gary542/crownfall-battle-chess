import { beforeEach, describe, expect, it } from "vitest";
import { useBattleStore } from "@/store/useBattleStore";

describe("useBattleStore state machine", () => {
  beforeEach(() => {
    useBattleStore.getState().startNewGame({
      mode: "vs_ai",
      playerColor: "w",
      aiTier: 2,
      arenaId: "obsidian_forge",
      cinematicsMode: "all",
    });
  });

  it("selects a friendly piece, shows legal targets, and triggers MOVING on quiet move", () => {
    const store = useBattleStore.getState();
    store.selectSquare("e2");
    expect(useBattleStore.getState().phase).toBe("SELECTED");
    expect(useBattleStore.getState().legalTargets).toContain("e4");

    useBattleStore.getState().selectSquare("e4");
    expect(useBattleStore.getState().phase).toBe("MOVING");
    expect(useBattleStore.getState().activeMotion?.isDuel).toBe(false);

    useBattleStore.getState().completeActiveMotion();
    const after = useBattleStore.getState();
    expect(after.turn).toBe("b");
    expect(after.phase).toBe("AI_THINKING");
    expect(after.moves).toHaveLength(1);
    expect(after.moves[0].san).toBe("e4");
  });

  it("triggers DUELING on capture and respects cinematicsMode pacing + skipDuel", () => {
    useBattleStore.getState().startNewGame({
      mode: "local_pvp",
      playerColor: "w",
      fen: "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      cinematicsMode: "all",
    });

    const ok = useBattleStore.getState().submitMove("e4", "d5");
    expect(ok).toBe(true);
    expect(useBattleStore.getState().phase).toBe("DUELING");
    expect(useBattleStore.getState().activeMotion?.isDuel).toBe(true);
    expect(useBattleStore.getState().activeMotion?.defenderType).toBe("p");

    // Skipping duel immediately applies capture cleanly
    useBattleStore.getState().skipDuel();
    expect(useBattleStore.getState().phase).toBe("IDLE");
    expect(useBattleStore.getState().capturesCount).toBe(1);
    expect(useBattleStore.getState().capturedByWhite).toEqual(["p"]);
  });

  it("skips pawn-vs-pawn duels when cinematicsMode is 'major'", () => {
    useBattleStore.getState().startNewGame({
      mode: "local_pvp",
      playerColor: "w",
      fen: "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      cinematicsMode: "major",
    });

    useBattleStore.getState().submitMove("e4", "d5");
    expect(useBattleStore.getState().phase).toBe("MOVING");
    expect(useBattleStore.getState().activeMotion?.isDuel).toBe(false);
  });

  it("handles promotion flow cleanly via PROMOTING -> MOVING -> queen on board", () => {
    useBattleStore.getState().startNewGame({
      mode: "local_pvp",
      playerColor: "w",
      fen: "8/4P3/8/8/8/8/k7/4K3 w - - 0 1",
      cinematicsMode: "off",
    });

    useBattleStore.getState().selectSquare("e7");
    useBattleStore.getState().selectSquare("e8");
    expect(useBattleStore.getState().phase).toBe("PROMOTING");

    useBattleStore.getState().choosePromotion("q");
    useBattleStore.getState().completeActiveMotion();
    const queen = useBattleStore
      .getState()
      .pieces.find((p) => p.square === "e8");
    expect(queen?.type).toBe("q");
  });

  it("records resignation as GAME_OVER with opponent as winner", () => {
    useBattleStore.getState().resignGame();
    const s = useBattleStore.getState();
    expect(s.phase).toBe("GAME_OVER");
    expect(s.customWinner).toBe("b");
    expect(s.customTermination).toBe("resignation");
  });
});
