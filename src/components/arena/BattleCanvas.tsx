"use client";

import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { ArenaEnvironment } from "@/components/arena/ArenaEnvironment";
import { CameraRig } from "@/components/arena/CameraRig";
import { ChessBoard3D } from "@/components/arena/ChessBoard3D";
import { DuelEffects3D } from "@/components/arena/DuelEffects3D";
import { PieceStandee3D } from "@/components/arena/PieceStandee3D";
import { FACTIONS, PIECE_SPECS } from "@/lib/assets/piece-manifest";
import { useBattleStore } from "@/store/useBattleStore";
import { FastForward, Swords } from "lucide-react";

function BattleScene() {
  const arenaId = useBattleStore((s) => s.arenaId);
  const pieces = useBattleStore((s) => s.pieces);

  return (
    <>
      <ArenaEnvironment arenaId={arenaId} />
      <ChessBoard3D />
      <Suspense fallback={null}>
        {pieces.map((piece) => (
          <PieceStandee3D key={piece.id} piece={piece} />
        ))}
      </Suspense>
      <DuelEffects3D />
      <CameraRig />
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={0.92}
          intensity={0.55}
        />
        <Vignette eskil={false} offset={0.22} darkness={0.52} />
      </EffectComposer>
    </>
  );
}

export function BattleCanvas() {
  const activeMotion = useBattleStore((s) => s.activeMotion);
  const skipDuel = useBattleStore((s) => s.skipDuel);

  // Spacebar skips an active duel immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && activeMotion?.isDuel) {
        e.preventDefault();
        skipDuel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeMotion, skipDuel]);

  const attackerSpec = activeMotion
    ? PIECE_SPECS[activeMotion.attackerType]
    : null;
  const defenderSpec =
    activeMotion?.defenderType ? PIECE_SPECS[activeMotion.defenderType] : null;
  const attackerFaction = activeMotion
    ? FACTIONS[activeMotion.attackerColor]
    : null;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 7.6, 8.6], fov: 40, near: 0.1, far: 80 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          powerPreference: "high-performance",
        }}
      >
        <BattleScene />
      </Canvas>

      {/* Cinematic Duel Clash Banner + 1-Click Skip */}
      {activeMotion?.isDuel && attackerSpec && defenderSpec && attackerFaction && (
        <div
          onClick={() => skipDuel()}
          className="pointer-events-auto absolute bottom-6 left-1/2 z-30 flex -translate-x-1/2 cursor-pointer items-center gap-4 rounded-2xl border border-amber-400/40 bg-stone-950/85 px-5 py-3 shadow-2xl backdrop-blur-md transition hover:border-amber-300/70"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Swords className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-[0.2em] text-amber-300/90 uppercase">
              {attackerFaction.name} · {attackerSpec.attackTitle}
            </div>
            <div className="text-sm font-bold text-stone-100">
              {attackerSpec.name} clashes with {defenderSpec.name}
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              skipDuel();
            }}
            className="ml-2 flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900/90 px-2.5 py-1.5 text-xs font-medium text-stone-300 hover:border-amber-400/50 hover:text-amber-200"
          >
            <FastForward className="h-3.5 w-3.5" />
            Skip
          </button>
        </div>
      )}
    </div>
  );
}
