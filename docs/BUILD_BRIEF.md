# Crownfall: Battle Chess — Engineering Build Brief

## 1. Build Summary & Actions Taken

Built **Crownfall: Battle Chess**, an original 3D Battle Chess web application reverse-engineered from the core mechanics of *Battle Chess 3D* (`com.wrexa.battlechess3d`) and powered by your 6 custom cracked-ivory warrior assets. The game runs on **Vercel Free Tier (Hobby)** with **Supabase Free Tier** (Email + Password authentication, Postgres profile/match persistence, Row-Level Security) and executes **Stockfish 19 Lite WASM** client-side in a Web Worker across four difficulty tiers.

| Action | File / Module | Purpose |
|---|---|---|
| Created | `scripts/forge-pieces.swift` | Extracts neural foreground cutouts (`VNGenerateForegroundInstanceMaskRequest`) from the 6 raw warrior images and forges 12 normalized `512×896` sprites (6 Radiant Ivory & Gold + 6 Obsidian & Molten Crimson). |
| Created | `scripts/setup-stockfish.mjs` | Stages the 1.8 MB `stockfish-19-lite-single` JS + WASM build into `public/engines/` with a runtime manifest so Vercel needs zero restrictive COOP/COEP headers. |
| Created | `supabase/migrations/0001_init.sql`, `scripts/run-migration.mjs` | Defines `profiles` and `matches` tables, auto-profile signup trigger (`on_auth_user_created`), and strict per-user RLS policies; applied directly to `crownfall-db`. |
| Created | `src/proxy.ts`, `src/lib/supabase/*`, `src/app/auth/*` | Implements Next.js 16 SSR cookie refresh proxy and Email + Password Sign-In / Sign-Up flow backed by Supabase Auth. |
| Created | `src/lib/chess/engine.ts`, `src/lib/chess/ai-tiers.ts`, `src/lib/chess/stockfish-client.ts` | Pure FIDE chess rules wrapper (`chess.js` v1.4), 3D board coordinate math, captured-material accounting, 4 Stockfish 19 UCI tiers, and an alpha-beta fallback engine. |
| Created | `src/store/useBattleStore.ts`, `src/lib/audio/battle-synth.ts` | Deterministic Zustand Battle State Machine (`IDLE → SELECTED → PROMOTING → MOVING / DUELING → AI_THINKING → GAME_OVER`) paired with a zero-dependency Web Audio API SFX synthesizer. |
| Created | `src/components/arena/*`, `src/lib/assets/piece-manifest.ts`, `src/lib/arenas/arena-presets.ts` | Three.js / React Three Fiber v9 3D lit battlefield with 3 arenas (*Obsidian Forge*, *Moonlit Sanctum*, *Sunlit Citadel*), sculpted metallic pedestals, Y-billboarded 2.5D warrior standees, 6 piece-specific duel animations, 3D shockwave/beam/shatter VFX, and dynamic camera swoops. |
| Created | `src/app/page.tsx`, `src/app/lobby/*`, `src/app/play/[matchId]/*`, `src/app/api/matches/*` | Hero showcase, War Room configurator + Battle Chronicle, full-bleed 3D Battle Arena HUD (eval bar, tactical hint beacon, SAN log, promotion modal, victory banner), and authenticated match persistence APIs. |
| Verified | `tests/chess-engine.test.ts`, `tests/battle-store.test.ts`, `scripts/verify-e2e.mjs` | 10 Vitest unit tests, TypeScript check, Next.js 16 production build, and live Playwright + Supabase end-to-end verification across all 3 arenas. |

---

## 2. Process-by-Process Breakdown

### Process 1: Piece Asset Cutout & Dual-Faction Forge
- **Role:** Converts the 6 opaque studio-lit warrior renders into 12 transparent, pedestal-aligned 3D standee textures representing two immediately distinguishable armies.
- **Inputs & Triggers:** Raw `512×1024` `.webp` images in `assets/raw/{pawn,rook,knight,bishop,queen,king}.webp` processed by `scripts/forge-pieces.swift`.
- **Step-by-Step Mechanics:** Runs Apple Vision foreground instance masking to isolate each warrior cleanly without eroding dark visor slits or cloak folds; crops to tight alpha bounds and anchors the feet at a uniform baseline on a `512×896` sRGB canvas; runs a pixel-level material shader separating low-saturation marble from warm gold trim to forge the Obsidian Legion (volcanic slate stone + molten crimson metal).
- **Outputs & Handoffs:** Writes 12 PNGs into `public/assets/pieces/{light,dark}/*.png`, consumed by `src/lib/assets/piece-manifest.ts` and preloaded into Three.js textures.

```mermaid
flowchart TD
    A["Raw 512x1024 WebP (assets/raw)"] --> B["Vision Neural Foreground Mask"]
    B --> C["Tight Alpha Crop & Baseline Anchor (512x896)"]
    C --> D["Export Radiant Order (light/*.png)"]
    C --> E["Separate Marble vs Gold Pixels"]
    E --> F["Recolor to Obsidian Stone & Molten Crimson"]
    F --> G["Export Obsidian Legion (dark/*.png)"]
```

---

### Process 2: Auth Gate & Match Persistence (Supabase + Next.js Proxy)
- **Role:** Protects `/lobby` and `/play/[matchId]` behind Email + Password authentication and persists match FEN/PGN, preferences, and W/L/D career statistics.
- **Inputs & Triggers:** Incoming browser requests hit `src/proxy.ts`; login/signup forms call Supabase Auth; War Room & Battle Arena invoke `/api/matches` and `/api/matches/[id]`.
- **Step-by-Step Mechanics:** `proxy.ts` refreshes SSR session cookies via `@supabase/ssr` and redirects unauthenticated traffic to `/auth?next=...`. On signup, Postgres trigger `on_auth_user_created` seeds `public.profiles`. On match launch, `POST /api/matches` inserts an active row. On each completed move or game-over transition, `PATCH /api/matches/[id]` updates `fen`, `pgn`, `move_count`, `captures_count`, and atomically increments `wins`/`losses`/`draws` + `highest_tier_beaten` exactly once.
- **Outputs & Handoffs:** Delivers authenticated `ProfileRow` and `MatchRow` records to Server Components (`lobby/page.tsx`, `play/[matchId]/page.tsx`) enforcing strict Row-Level Security (`auth.uid() = player_id`).

```mermaid
flowchart TD
    A["HTTP Request"] --> B["src/proxy.ts (Refresh Auth Cookie)"]
    B --> C{"Authenticated Session?"}
    C -- No --> D["Redirect to /auth?next=..."]
    C -- Yes --> E["Route / Lobby / Match API"]
    E --> F["Supabase Postgres (RLS Enforced)"]
    F --> G{"Match Completed?"}
    G -- Yes --> H["Update W/L/D & Highest Tier Beaten"]
    G -- No --> I["Persist Active FEN & PGN"]
```

---

### Process 3: Battle State Machine & Chess Rules Core
- **Role:** Guarantees 100% FIDE-legal chess execution while cleanly separating visual animation time (`MOVING` / `DUELING`) from authoritative board commits.
- **Inputs & Triggers:** Tile/piece clicks (`selectSquare`), promotion modal selection (`choosePromotion`), Stockfish UCI replies (`submitMove`), or user skip (`skipDuel`).
- **Step-by-Step Mechanics:** Validates moves via `chess.js`; detects promotion squares before animating; evaluates `cinematicsMode` (`all` / `major` / `fast` / `off`) on captures to choose between a quick glide (`280ms`) or a full choreographed duel (`650ms–1500ms`); locks user clicks during animations; commits the move in `completeActiveMotion()`, triggers check/game-over audio, and transitions to `AI_THINKING`, `GAME_OVER`, or `IDLE`.
- **Outputs & Handoffs:** Exposes reactive board pieces, highlights, `activeMotion`, and `phase` to the 3D scene, Stockfish AI hook, and HUD.

```mermaid
flowchart TD
    A["User Click / AI UCI Move"] --> B["Validate Move with chess.js"]
    B --> C{"Pawn Promotion?"}
    C -- Yes --> D["PROMOTING Modal"]
    D --> E["Check Capture & Cinematics Mode"]
    C -- No --> E
    E --> F{"Play Capture Duel?"}
    F -- Yes --> G["DUELING (650ms-1500ms + Skip)"]
    F -- No --> H["MOVING (280ms Glide/Vault)"]
    G --> I["completeActiveMotion()"]
    H --> I
    I --> J{"Game Over or AI Turn?"}
    J -- Over --> K["GAME_OVER + Save Result"]
    J -- AI Turn --> L["AI_THINKING"]
    J -- Human Turn --> M["IDLE"]
```

---

### Process 4: 3D Lit Battlefield, Standees & Duel VFX Engine
- **Role:** Renders the 60 FPS WebGL diorama, camera choreography, 6 archetype combat animations, shatter physics, and procedural Web Audio SFX.
- **Inputs & Triggers:** Subscribes to `useBattleStore` (`pieces`, `activeMotion`, `arenaId`, `cameraPreset`, `selectedSquare`, `legalTargets`).
- **Step-by-Step Mechanics:** `ArenaEnvironment` configures arena lighting, fog, dais under-glow, and drifting ambient particles. `ChessBoard3D` renders 64 beveled PBR tiles with glowing legal-move runes, capture reticles, check halos, and emerald hint beacons. `PieceStandee3D` Y-billboards each warrior sprite atop a rank-scaled metallic pedestal and drives `useFrame` combat trajectories (lunge, parabolic vault, arcane hover, hammer charge, 360° blade spin, overhead cleave) synced with `DuelEffects3D` (shockwave rings, beams, 18 shatter shards) and `CameraRig` (duel zoom swoop + impact micro-shake).
- **Outputs & Handoffs:** Calls `battleAudio.playDuelClash()` on impact frames (`t ≈ 0.46`) and invokes `completeActiveMotion()` at `t >= 1`.

```mermaid
flowchart TD
    A["useBattleStore Frame State"] --> B["ArenaEnvironment (Lights & Particles)"]
    A --> C["ChessBoard3D (Tiles & Glowing Runes)"]
    A --> D["PieceStandee3D (useFrame Choreography)"]
    D --> E{"Is Impact Frame (t=0.46)?"}
    E -- Yes --> F["Fire Web Audio Clash + Camera Shake + Shatter Shards"]
    E -- No --> G["Interpolate Position & Y-Billboard"]
    F --> H{"Animation Complete (t>=1)?"}
    G --> H
    H -- Yes --> I["Trigger completeActiveMotion()"]
```

---

### Process 5: Stockfish 19 WASM Web Worker AI & Fallback
- **Role:** Computes calibrated computer replies and tactical hints completely off the main thread with zero Vercel server CPU usage.
- **Inputs & Triggers:** `BattleArenaClient` reacts whenever `phase === "AI_THINKING"` or the user clicks **Hint**.
- **Step-by-Step Mechanics:** `StockfishClient` fetches `/engines/manifest.json`, spawns a dedicated Web Worker running `stockfish-19-lite-single.js/.wasm`, configures UCI `Skill Level`, `UCI_LimitStrength`, `UCI_Elo`, `depth`, and `movetime` per tier (`Squire` → `Overlord`), parses live `score cp` / `score mate` lines for the Eval Bar, and pads a natural minimum think delay (`420–560ms`). If WASM fails or times out, a deterministic alpha-beta minimax fallback guarantees the game never hangs.
- **Outputs & Handoffs:** Returns `{ uci, evalCp, mateIn, source }` to `BattleArenaClient`, which updates the Eval Bar and dispatches `submitMove(...)` (or `setHintMove(...)`).

```mermaid
flowchart TD
    A["AI_THINKING or Hint Click"] --> B["StockfishClient.findBestMove(fen, tier)"]
    B --> C{"WASM Worker Ready?"}
    C -- Yes --> D["Send UCI Tier Options & Position"]
    D --> E["Stream Eval CP & Wait for bestmove"]
    E --> F{"Timed Out?"}
    F -- No --> G["Return Stockfish UCI + Eval"]
    F -- Yes --> H["Run Local Alpha-Beta Fallback"]
    C -- No --> H
    G --> I["Update Eval Bar & Dispatch submitMove()"]
    H --> I
```

---

## 3. How Everything Knits Together

Trace of a single human capture move through the full system:
1. **Selection:** Player clicks their Rook on the 3D board (`ChessBoard3D` / `PieceStandee3D` → `selectSquare`). `useBattleStore` queries `chess.js`, plays a Web Audio chime, and lights legal empty runes + crimson capture crosshairs.
2. **Duel Ignition:** Player clicks the enemy Knight square. `submitMove` validates the move, sees `captured: 'n'`, checks `cinematicsMode`, and enters `phase: "DUELING"` with `activeMotion` (`archetype: "hammer_quake"`).
3. **3D Clash & Swoop:** `CameraRig` zooms smoothly onto the target square while `PieceStandee3D` charges and raises the Rook; at `t = 0.46`, `battleAudio` synthesizes a bass masonry smash, `CameraRig` applies micro-shake, and `DuelEffects3D` detonates an expanding shockwave ring plus 18 crimson-obsidian shards as the Knight shatters.
4. **Commit & Persistence:** At `t = 1` (or immediately on click/Spacebar skip), `completeActiveMotion()` commits the move to `chess.js`, updates SAN history & trophy trays, fires `PATCH /api/matches/[id]` to save FEN/PGN to Supabase Postgres, and sets `phase: "AI_THINKING"`.
5. **AI Counterstrike:** `BattleArenaClient` invokes `StockfishClient.findBestMove(fen, aiTier)` in the Web Worker, updates the left-edge Eval Bar, and dispatches the AI's reply back into step 2.

```mermaid
flowchart LR
    Assets["1. Forged 12 Piece Sprites"] -->|"PNG Textures"| Scene["4. 3D Battlefield & Duel VFX"]
    Auth["2. Supabase Auth & Proxy"] -->|"Session + MatchRow"| HUD["War Room & Battle HUD"]
    HUD -->|"Click / Hint / Undo"| Store["3. Zustand Battle State Machine"]
    Store <-->|"State + completeActiveMotion()"| Scene
    Store -->|"AI_THINKING + FEN"| AI["5. Stockfish 19 Web Worker"]
    AI -->|"UCI bestmove + Eval"| Store
    Store -->|"FEN / PGN / Result"| API["Match Persistence API"]
    API -->|"RLS-Guarded Writes"| DB[("Supabase Postgres")]
```

---

## 4. Verification & Edge Cases

- **Unit Tests (`pnpm test`):** 10/10 tests passing across `tests/chess-engine.test.ts` (3D coordinate math, square parity, Scholar's Mate checkmate detection, promotion detection) and `tests/battle-store.test.ts` (selection, quiet moves, duel triggering, `major` pacing filter, instant `skipDuel`, promotion modal flow, resignation).
- **Type-Check & Production Build (`pnpm typecheck && pnpm build`):** Zero TypeScript errors; Next.js 16.5 Turbopack production bundle compiles cleanly with `proxy.ts` and Stockfish WASM staging.
- **End-to-End Live Verification (`scripts/verify-e2e.mjs`):** Tested against live local server + live Supabase `crownfall-db` (confirmed user sign-in → War Room → Match creation → 3D WebGL battlefield render → Stockfish 19 Hint beacon → Arena switching across *Obsidian Forge*, *Moonlit Sanctum*, *Sunlit Citadel* → Piece Badge toggle → zero console/page errors).
- **Edge Cases Handled:**
  - *En passant* captures target the true adjacent pawn square for shatter VFX while moving the attacking pawn to the diagonal landing square.
  - Clicking or pressing `Space` during any duel cleanly fast-forwards to `completeActiveMotion()` without dropping moves or desyncing AI turns.
  - If WebAssembly fails in a restricted browser environment, `StockfishClient` seamlessly falls back to a built-in alpha-beta minimax solver.
  - Supabase `profiles` rows are defensively upserted if a user existed prior to the signup trigger, and W/L/D stats increment exactly once per completed match.
- **Planned V2 Expansion:** Online 2-player PvP with Supabase Realtime move sync, Presence lobby, and direct player-to-player battle invites (schema designed for clean additive migration).
