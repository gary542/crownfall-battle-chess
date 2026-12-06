"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FACTIONS } from "@/lib/assets/piece-manifest";
import { squareToCoords } from "@/lib/chess/engine";
import { useBattleStore } from "@/store/useBattleStore";

const SHARD_COUNT = 18;

export function DuelEffects3D() {
  const activeMotion = useBattleStore((s) => s.activeMotion);

  const ringRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);
  const slashRef = useRef<THREE.Mesh>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);
  const shardsRef = useRef<THREE.Group>(null);

  const shardVectors = useMemo(() => {
    return Array.from({ length: SHARD_COUNT }, (_, i) => {
      const angle = (i / SHARD_COUNT) * Math.PI * 2 + (i % 3) * 0.22;
      const speed = 1.1 + ((i * 37) % 100) * 0.018;
      const lift = 1.6 + ((i * 53) % 100) * 0.022;
      const spin = 4 + (i % 5) * 1.8;
      const size = 0.065 + (i % 4) * 0.022;
      return {
        vx: Math.cos(angle) * speed,
        vy: lift,
        vz: Math.sin(angle) * speed,
        spin,
        size,
      };
    });
  }, []);

  useFrame(() => {
    if (!activeMotion || !activeMotion.isDuel) return;

    const t = Math.max(
      0,
      Math.min(1, (performance.now() - activeMotion.startedAt) / activeMotion.durationMs)
    );
    const impactCoords = squareToCoords(
      activeMotion.defenderSquare ?? activeMotion.to
    );

    // Impact shockwave ring (fires at t = 0.44 -> 0.88)
    if (ringRef.current) {
      const ringT = (t - 0.44) / 0.44;
      const active = ringT > 0 && ringT < 1;
      ringRef.current.visible = active;
      if (active) {
        const s = 0.25 + ringT * 2.2;
        ringRef.current.position.set(impactCoords.x, 0.08, impactCoords.z);
        ringRef.current.scale.set(s, s, 1);
        const mat = ringRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - ringT) * 0.92;
      }
    }

    // Arcane smite / Sovereign judgment vertical beam (t = 0.36 -> 0.72)
    if (beamRef.current) {
      const showBeam =
        activeMotion.archetype === "arcane_smite" ||
        activeMotion.archetype === "sovereign_cleave" ||
        activeMotion.archetype === "royal_nova";
      const beamT = (t - 0.36) / 0.36;
      beamRef.current.visible = showBeam && beamT > 0 && beamT < 1;
      if (beamRef.current.visible) {
        const width = Math.sin(beamT * Math.PI) * 0.42;
        beamRef.current.position.set(impactCoords.x, 2.2, impactCoords.z);
        beamRef.current.scale.set(width, 1, width);
        const mat = beamRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(beamT * Math.PI) * 0.82;
      }
    }

    // Spinning blade crescent slash (Queen / Pawn / Knight)
    if (slashRef.current) {
      const slashT = (t - 0.4) / 0.28;
      slashRef.current.visible = slashT > 0 && slashT < 1;
      if (slashRef.current.visible) {
        slashRef.current.position.set(impactCoords.x, 0.85, impactCoords.z);
        slashRef.current.rotation.z = slashT * Math.PI * 2.4;
        slashRef.current.scale.setScalar(0.6 + slashT * 1.15);
        const mat = slashRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - slashT) * 0.95;
      }
    }

    // Impact point-light bloom burst
    if (flashLightRef.current) {
      const flashT = (t - 0.44) / 0.26;
      if (flashT > 0 && flashT < 1) {
        flashLightRef.current.position.set(impactCoords.x, 0.9, impactCoords.z);
        flashLightRef.current.intensity = Math.sin(flashT * Math.PI) * 10;
      } else {
        flashLightRef.current.intensity = 0;
      }
    }

    // Shatter debris shards bursting outward from defeated warrior (t = 0.50 -> 1.0)
    if (shardsRef.current) {
      const shatterT = (t - 0.5) / 0.5;
      shardsRef.current.visible = shatterT > 0 && shatterT < 1;
      if (shardsRef.current.visible) {
        shardsRef.current.position.set(impactCoords.x, 0.55, impactCoords.z);
        shardsRef.current.children.forEach((child, idx) => {
          const v = shardVectors[idx];
          const x = v.vx * shatterT;
          const y = Math.max(-0.48, v.vy * shatterT - 3.6 * shatterT * shatterT);
          const z = v.vz * shatterT;
          child.position.set(x, y, z);
          child.rotation.set(
            shatterT * v.spin,
            shatterT * v.spin * 0.7,
            shatterT * v.spin * 1.1
          );
          child.scale.setScalar(Math.max(0.01, (1 - shatterT) * 1.15));
        });
      }
    }
  });

  if (!activeMotion || !activeMotion.isDuel) return null;

  const attackerFaction = FACTIONS[activeMotion.attackerColor];
  const defenderFaction = FACTIONS[activeMotion.defenderColor ?? "b"];

  return (
    <group>
      <mesh ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.56, 36]} />
        <meshBasicMaterial
          color={attackerFaction.vfxPrimary}
          transparent
          opacity={0.9}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh ref={beamRef} visible={false}>
        <cylinderGeometry args={[0.45, 0.65, 4.4, 20, 1, true]} />
        <meshBasicMaterial
          color={attackerFaction.vfxPrimary}
          transparent
          opacity={0.75}
          toneMapped={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <mesh ref={slashRef} visible={false} rotation={[Math.PI / 3, 0, 0]}>
        <ringGeometry args={[0.52, 0.68, 24, 1, 0, Math.PI * 1.35]} />
        <meshBasicMaterial
          color={attackerFaction.vfxSecondary}
          transparent
          opacity={0.9}
          toneMapped={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <pointLight
        ref={flashLightRef}
        intensity={0}
        distance={6}
        color={attackerFaction.vfxPrimary}
      />

      <group ref={shardsRef} visible={false}>
        {shardVectors.map((v, idx) => (
          <mesh key={idx}>
            <octahedronGeometry args={[v.size, 0]} />
            <meshStandardMaterial
              color={idx % 3 === 0 ? defenderFaction.vfxPrimary : defenderFaction.pedestalColor}
              emissive={defenderFaction.vfxPrimary}
              emissiveIntensity={idx % 3 === 0 ? 1.8 : 0.45}
              toneMapped={false}
              roughness={0.35}
              metalness={0.5}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
