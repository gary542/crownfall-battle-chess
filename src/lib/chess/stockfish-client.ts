import { Chess } from "chess.js";
import { AI_TIERS } from "@/lib/chess/ai-tiers";
import type { AiTier } from "@/lib/supabase/types";

interface EngineManifest {
  workerFile: string;
}

export interface SearchResult {
  uci: string;
  evalCp: number | null;
  mateIn: number | null;
  source: "stockfish" | "fallback";
}

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

/**
 * Lightweight deterministic alpha-beta fallback in case WASM Worker fails to initialize
 * (e.g., restricted browsers or offline sandbox). Guarantees the AI never stalls.
 */
function fallbackBestMove(fen: string, tier: AiTier): SearchResult {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    return { uci: "", evalCp: 0, mateIn: null, source: "fallback" };
  }

  // Tier 1 adds fun human-like variety
  if (tier === 1 && Math.random() < 0.35) {
    const pick = moves[Math.floor(Math.random() * moves.length)];
    return {
      uci: `${pick.from}${pick.to}${pick.promotion ?? ""}`,
      evalCp: 0,
      mateIn: null,
      source: "fallback",
    };
  }

  const evalBoard = (c: Chess) => {
    if (c.isCheckmate()) return c.turn() === "w" ? -99999 : 99999;
    if (c.isDraw()) return 0;
    let score = 0;
    const b = c.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const cell = b[r][f];
        if (!cell) continue;
        const val = PIECE_VALUES[cell.type] ?? 0;
        const centerBonus =
          (3.5 - Math.abs(3.5 - f)) * 6 + (3.5 - Math.abs(3.5 - r)) * 6;
        score += cell.color === "w" ? val + centerBonus : -(val + centerBonus);
      }
    }
    return score;
  };

  const depth = tier >= 3 ? 2 : 1;
  const maximizing = chess.turn() === "w";

  const minimax = (
    c: Chess,
    d: number,
    alpha: number,
    beta: number,
    isMax: boolean
  ): number => {
    if (d === 0 || c.isGameOver()) return evalBoard(c);
    const legal = c.moves({ verbose: true });
    if (isMax) {
      let best = -Infinity;
      for (const m of legal) {
        c.move(m);
        best = Math.max(best, minimax(c, d - 1, alpha, beta, false));
        c.undo();
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        c.move(m);
        best = Math.min(best, minimax(c, d - 1, alpha, beta, true));
        c.undo();
        beta = Math.min(beta, best);
        if (beta <= alpha) break;
      }
      return best;
    }
  };

  let bestMove = moves[0];
  let bestScore = maximizing ? -Infinity : Infinity;

  for (const m of moves) {
    chess.move(m);
    const s = minimax(chess, depth - 1, -Infinity, Infinity, !maximizing);
    chess.undo();
    if (maximizing ? s > bestScore : s < bestScore) {
      bestScore = s;
      bestMove = m;
    }
  }

  return {
    uci: `${bestMove.from}${bestMove.to}${bestMove.promotion ?? ""}`,
    evalCp: bestScore,
    mateIn: null,
    source: "fallback",
  };
}

export class StockfishClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<boolean> | null = null;
  private pendingResolve: ((res: SearchResult) => void) | null = null;
  private lastEvalCp: number | null = null;
  private lastMateIn: number | null = null;
  private disposed = false;

  public async init(): Promise<boolean> {
    if (this.readyPromise) return this.readyPromise;
    if (typeof window === "undefined") return false;

    this.readyPromise = new Promise<boolean>(async (resolve) => {
      try {
        const res = await fetch("/engines/manifest.json", { cache: "force-cache" });
        if (!res.ok) {
          resolve(false);
          return;
        }
        const manifest = (await res.json()) as EngineManifest;
        const worker = new Worker(manifest.workerFile);
        this.worker = worker;

        let settled = false;
        const timeout = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(false);
          }
        }, 6000);

        worker.onmessage = (event) => {
          const line = String(event.data ?? "").trim();
          if (!line) return;

          if (line === "readyok" && !settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(true);
            return;
          }

          if (line.startsWith("info ") && line.includes(" score ")) {
            const cpMatch = line.match(/score cp (-?\d+)/);
            const mateMatch = line.match(/score mate (-?\d+)/);
            if (cpMatch) {
              this.lastEvalCp = Number(cpMatch[1]);
              this.lastMateIn = null;
            } else if (mateMatch) {
              this.lastMateIn = Number(mateMatch[1]);
              this.lastEvalCp = null;
            }
          }

          if (line.startsWith("bestmove ")) {
            const parts = line.split(/\s+/);
            const uci = parts[1] && parts[1] !== "(none)" ? parts[1] : "";
            const cb = this.pendingResolve;
            this.pendingResolve = null;
            if (cb) {
              cb({
                uci,
                evalCp: this.lastEvalCp,
                mateIn: this.lastMateIn,
                source: "stockfish",
              });
            }
          }
        };

        worker.onerror = () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(false);
          }
        };

        worker.postMessage("uci");
        worker.postMessage("isready");
      } catch {
        resolve(false);
      }
    });

    return this.readyPromise;
  }

  public async findBestMove(fen: string, tier: AiTier): Promise<SearchResult> {
    const spec = AI_TIERS[tier];
    const started = performance.now();

    const ok = await this.init();
    if (!ok || !this.worker || this.disposed) {
      const fb = fallbackBestMove(fen, tier);
      await this.padThinkTime(started, spec.minThinkMs);
      return fb;
    }

    // For Squire (tier 1), occasionally pick a slightly suboptimal legal move after Stockfish check
    // so beginners can enjoy real tactical counterplay
    if (tier === 1 && Math.random() < 0.28) {
      const fb = fallbackBestMove(fen, 1);
      await this.padThinkTime(started, spec.minThinkMs);
      return fb;
    }

    this.lastEvalCp = null;
    this.lastMateIn = null;

    const searchResult = await new Promise<SearchResult>((resolve) => {
      const guardTimer = window.setTimeout(() => {
        if (this.pendingResolve) {
          this.pendingResolve = null;
          this.worker?.postMessage("stop");
          resolve(fallbackBestMove(fen, tier));
        }
      }, spec.moveTimeMs + 3500);

      this.pendingResolve = (res) => {
        window.clearTimeout(guardTimer);
        resolve(res);
      };

      this.worker!.postMessage("stop");
      this.worker!.postMessage(`setoption name Skill Level value ${spec.skillLevel}`);
      this.worker!.postMessage(
        `setoption name UCI_LimitStrength value ${spec.limitStrength ? "true" : "false"}`
      );
      if (spec.limitStrength && spec.uciElo) {
        this.worker!.postMessage(`setoption name UCI_Elo value ${spec.uciElo}`);
      }
      this.worker!.postMessage(`position fen ${fen}`);
      this.worker!.postMessage(
        `go depth ${spec.depth} movetime ${spec.moveTimeMs}`
      );
    });

    await this.padThinkTime(started, spec.minThinkMs);
    if (!searchResult.uci) {
      return fallbackBestMove(fen, tier);
    }
    return searchResult;
  }

  public stop(): void {
    this.worker?.postMessage("stop");
    this.pendingResolve = null;
  }

  public terminate(): void {
    this.disposed = true;
    this.pendingResolve = null;
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
  }

  private async padThinkTime(started: number, minMs: number): Promise<void> {
    const elapsed = performance.now() - started;
    if (elapsed < minMs) {
      await new Promise((r) => window.setTimeout(r, minMs - elapsed));
    }
  }
}
