import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import { Crown, Swords, Shield, Sparkles, ArrowRight } from "lucide-react";

const SHOWCASE_PIECES = [
  { name: "Vanguard Pawn", light: "/assets/pieces/light/pawn.png", dark: "/assets/pieces/dark/pawn.png", move: "Shield-Spear Lunge" },
  { name: "Warhorse Knight", light: "/assets/pieces/light/knight.png", dark: "/assets/pieces/dark/knight.png", move: "Skyfall Vault" },
  { name: "Mitre Cleric", light: "/assets/pieces/light/bishop.png", dark: "/assets/pieces/dark/bishop.png", move: "Runed Crozier Smite" },
  { name: "Bastion Rook", light: "/assets/pieces/light/rook.png", dark: "/assets/pieces/dark/rook.png", move: "Siege Hammer Quake" },
  { name: "Crown Queen", light: "/assets/pieces/light/queen.png", dark: "/assets/pieces/dark/queen.png", move: "Sovereign Blade Nova" },
  { name: "High King", light: "/assets/pieces/light/king.png", dark: "/assets/pieces/dark/king.png", move: "Judgment Greatsword" },
];

export default async function HomePage() {
  const supabase = await createServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#09080a] text-stone-100">
      {/* Atmospheric background glows */}
      <div className="pointer-events-none absolute top-[-12%] left-[12%] h-[520px] w-[520px] rounded-full bg-amber-500/12 blur-[150px]" />
      <div className="pointer-events-none absolute right-[8%] bottom-[-10%] h-[520px] w-[520px] rounded-full bg-rose-600/15 blur-[150px]" />

      {/* Header */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-[0.2em] text-stone-100">
              CROWNFALL
            </div>
            <div className="text-[10px] tracking-[0.25em] text-amber-300/75 uppercase">
              3D Battle Chess
            </div>
          </div>
        </div>

        <Link
          href={user ? "/lobby" : "/auth"}
          className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold tracking-wider text-amber-200 uppercase transition hover:bg-amber-500/25"
        >
          {user ? "Enter War Room" : "Sign In"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-6 pt-8 pb-16 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-amber-200">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Stockfish 19 WASM · 3D Diorama Arenas · Choreographed Duels
          </div>

          <h1 className="font-display text-4xl leading-[1.12] font-bold tracking-wide text-stone-50 sm:text-5xl lg:text-6xl">
            EVERY CAPTURE IS A{" "}
            <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-rose-400 bg-clip-text text-transparent">
              CLASH OF TITANS
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-300">
            Command the battle-scarred marble champions of the{" "}
            <span className="font-semibold text-amber-200">Radiant Order</span>{" "}
            against the volcanic steel of the{" "}
            <span className="font-semibold text-rose-300">Obsidian Legion</span>.
            Full FIDE chess rules beneath a 60 FPS 3D battlefield with dynamic
            camera swoops, shatter VFX, and four calibrated Stockfish AI tiers.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={user ? "/lobby" : "/auth"}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-7 py-4 text-sm font-bold tracking-wider text-stone-950 uppercase shadow-[0_0_36px_rgba(245,180,65,0.38)] transition hover:scale-[1.02] hover:brightness-110"
            >
              <Swords className="h-4 w-4" />
              {user ? "Command Your Army" : "Sign In & Battle AI"}
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 border-t border-stone-800/80 pt-6">
            <div>
              <div className="font-display text-xl font-bold text-amber-300">4 Tiers</div>
              <div className="text-xs text-stone-400">Squire to Overlord AI</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-amber-300">3 Arenas</div>
              <div className="text-xs text-stone-400">Dynamic 3D lighting & FX</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-amber-300">6 Duels</div>
              <div className="text-xs text-stone-400">Unique piece finishers</div>
            </div>
          </div>
        </div>

        {/* Hero Dual-Faction Showcase Stage */}
        <div className="relative lg:col-span-6">
          <div className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-b from-stone-900/70 via-stone-950/90 to-black p-6 shadow-2xl">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_35%,rgba(245,197,107,0.16),transparent_55%),radial-gradient(circle_at_72%_45%,rgba(239,68,85,0.2),transparent_55%)]" />
            <div className="relative grid grid-cols-2 items-end gap-2 pt-2">
              <div className="flex flex-col items-center">
                <img
                  src="/assets/pieces/light/queen.png"
                  alt="Radiant Order Queen"
                  className="h-72 w-auto object-contain drop-shadow-[0_14px_28px_rgba(245,197,107,0.32)] sm:h-80"
                />
                <span className="mt-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold tracking-widest text-amber-200 uppercase">
                  Radiant Order
                </span>
              </div>
              <div className="flex flex-col items-center">
                <img
                  src="/assets/pieces/dark/king.png"
                  alt="Obsidian Legion King"
                  className="h-72 w-auto object-contain drop-shadow-[0_14px_28px_rgba(239,68,85,0.35)] sm:h-80"
                />
                <span className="mt-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-[11px] font-semibold tracking-widest text-rose-300 uppercase">
                  Obsidian Legion
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Roster Gallery */}
      <section className="relative z-10 mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-6 flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-amber-300/80 uppercase">
          <Shield className="h-4 w-4" />
          The Twelve Forged Champions
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {SHOWCASE_PIECES.map((p) => (
            <div
              key={p.name}
              className="group relative overflow-hidden rounded-2xl border border-stone-800/90 bg-stone-950/80 p-4 transition hover:border-amber-400/40"
            >
              <div className="relative flex h-44 items-end justify-center">
                <img
                  src={p.light}
                  alt={p.name}
                  className="h-40 w-auto object-contain transition duration-300 group-hover:scale-105 group-hover:opacity-0"
                />
                <img
                  src={p.dark}
                  alt={`${p.name} Obsidian`}
                  className="absolute bottom-0 h-40 w-auto object-contain opacity-0 transition duration-300 group-hover:scale-105 group-hover:opacity-100"
                />
              </div>
              <div className="mt-3 text-center">
                <div className="font-display text-xs font-bold tracking-wider text-stone-100 uppercase">
                  {p.name}
                </div>
                <div className="mt-0.5 text-[11px] text-amber-300/75">
                  {p.move}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
