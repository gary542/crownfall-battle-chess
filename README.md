# Crownfall: 3D Battle Chess

An original 3D Battle Chess web game built with **Next.js 16**, **Three.js / React Three Fiber v9**, **Stockfish 19 Lite WASM**, and **Supabase** — engineered to run smoothly on **Vercel Free Tier (Hobby)**.

## Highlights
- **Custom 2.5D Animated Warrior Standees:** 12 forged transparent sprites (6 *Radiant Order* cracked-ivory & gold + 6 *Obsidian Legion* charred basalt & molten crimson) mounted on rank-scaled sculpted 3D pedestals.
- **Choreographed Capture Duels:** 6 distinct piece-archetype combat animations (*Shield-Spear Lunge*, *Skyfall Vault*, *Runed Crozier Smite*, *Siege Hammer Quake*, *Sovereign Blade Nova*, *Judgment Greatsword*) with dynamic camera swoops, impact shockwaves, 18-shard shatter physics, and procedural Web Audio SFX.
- **Pacing Controls:** Toggle *Every Duel*, *Major Pieces Only*, *Fast (0.6s)*, or *Classic Off*, plus instant click / `Spacebar` skip.
- **3 Atmospheric 3D Arenas:** *Obsidian Forge*, *Moonlit Sanctum*, and *Sunlit Citadel*.
- **Stockfish 19 WASM Web Worker AI:** 4 calibrated difficulty tiers (*Squire*, *Vanguard*, *Commander*, *Overlord*), live Eval Bar, and 1-click Tactical Hint beacons — running 100% client-side.
- **Email Sign-In & Battle Chronicle:** Supabase Auth + Postgres RLS saves your matches and tracks your career W/L/D record and highest AI tier conquered.

## Local Development

```bash
pnpm install
pnpm setup:stockfish
pnpm db:migrate
pnpm dev
```

## Architecture & Build Brief
See [docs/BUILD_BRIEF.md](docs/BUILD_BRIEF.md) and open `docs/architecture-viewer.html` for the interactive system architecture map.
