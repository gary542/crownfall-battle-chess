"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import {
  FACTIONS,
  getPieceTextureUrl,
  PIECE_SPECS,
} from "@/lib/assets/piece-manifest";
import { battleAudio } from "@/lib/audio/battle-synth";
import { squareToCoords, type BoardPiece } from "@/lib/chess/engine";
import { useBattleStore } from "@/store/useBattleStore";

interface PieceStandee3DProps {
  piece: BoardPiece;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function PieceStandee3D({ piece }: PieceStandee3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const standeeRef = useRef<THREE.Group>(null);
  const spriteMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const clashSoundFiredRef = useRef(false);

  const selectedSquare = useBattleStore((s) => s.selectedSquare);
  const activeMotion = useBattleStore((s) => s.activeMotion);
  const showPieceBadges = useBattleStore((s) => s.showPieceBadges);
  const selectSquare = useBattleStore((s) => s.selectSquare);
  const completeActiveMotion = useBattleStore((s) => s.completeActiveMotion);

  const spec = PIECE_SPECS[piece.type];
  const faction = FACTIONS[piece.color];
  const textureUrl = getPieceTextureUrl(piece.color, piece.type);
  const texture = useLoader(THREE.TextureLoader, textureUrl);

  useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
  }, [texture]);

  const baseCoords = useMemo(() => squareToCoords(piece.square), [piece.square]);
  const isSelected = selectedSquare === piece.square;
  const isAttacker = activeMotion?.from === piece.square;
  const isDefender = activeMotion?.defenderSquare === piece.square;

  useEffect(() => {
    clashSoundFiredRef.current = false;
  }, [activeMotion?.startedAt]);

  // Idle phase seed unique per piece
  const idleSeed = useMemo(
    () => (piece.square.charCodeAt(0) * 13 + Number(piece.square[1]) * 7) * 0.37,
    [piece.square]
  );

  useFrame((state) => {
    if (!groupRef.current || !standeeRef.current) return;

    const now = performance.now();
    const clock = state.clock.elapsedTime;

    // 1. Face camera cleanly around Y axis (HD-2D billboard standee so art never disappears edge-on)
    const camPos = state.camera.position;
    const worldPos = groupRef.current.position;
    const yaw = Math.atan2(camPos.x - worldPos.x, camPos.z - worldPos.z);
    standeeRef.current.rotation.y = yaw;

    // Default idle transform
    let posX = baseCoords.x;
    let posY = 0;
    let posZ = baseCoords.z;
    let tiltX = 0;
    let tiltZ = 0;
    let extraSpin = 0;
    let scaleMult = 1;
    let visible = true;
    let flashIntensity = isSelected ? 0.22 : 0;

    if (isSelected) {
      posY = 0.14 + Math.sin(clock * 4.2) * 0.04;
      scaleMult = 1.05;
    } else {
      // Subtle heroic breathing float
      posY = Math.sin(clock * 1.9 + idleSeed) * 0.015;
    }

    // 2. Active Move or Choreographed Duel!
    if (activeMotion && (isAttacker || isDefender)) {
      const targetCoords = squareToCoords(activeMotion.to);
      const fromCoords = squareToCoords(activeMotion.from);
      const rawT = (now - activeMotion.startedAt) / activeMotion.durationMs;
      const t = Math.max(0, Math.min(1, rawT));

      if (!activeMotion.isDuel && isAttacker) {
        // Standard smooth glide (Knight vaults in a crisp parabola!)
        const e = easeInOutQuad(t);
        posX = THREE.MathUtils.lerp(fromCoords.x, targetCoords.x, e);
        posZ = THREE.MathUtils.lerp(fromCoords.z, targetCoords.z, e);
        const arcH = piece.type === "n" ? 0.95 : 0.18;
        posY = Math.sin(t * Math.PI) * arcH;

        if (rawT >= 1) {
          completeActiveMotion();
        }
      } else if (activeMotion.isDuel) {
        const dx = targetCoords.x - fromCoords.x;
        const dz = targetCoords.z - fromCoords.z;
        const dist = Math.hypot(dx, dz) || 1;
        const dirX = dx / dist;
        const dirZ = dz / dist;
        // Duel stance point right in front of the defender
        const clashX = targetCoords.x - dirX * 0.72;
        const clashZ = targetCoords.z - dirZ * 0.72;

        if (isAttacker) {
          if (t < 0.28) {
            // Phase 1: Charge into duel range
            const p = easeOutCubic(t / 0.28);
            posX = THREE.MathUtils.lerp(fromCoords.x, clashX, p);
            posZ = THREE.MathUtils.lerp(fromCoords.z, clashZ, p);
            posY = Math.sin(p * Math.PI) * (piece.type === "n" ? 0.75 : 0.2);
          } else if (t < 0.56) {
            // Phase 2: Archetype Windup -> Impact Strike!
            const p = (t - 0.28) / 0.28;
            if (p >= 0.65 && !clashSoundFiredRef.current) {
              clashSoundFiredRef.current = true;
              battleAudio.playDuelClash(activeMotion.archetype);
            }

            switch (activeMotion.archetype) {
              case "spear_thrust": {
                const lunge = p < 0.45 ? -p * 0.5 : Math.sin(((p - 0.45) / 0.55) * Math.PI) * 0.72;
                posX = clashX + dirX * lunge;
                posZ = clashZ + dirZ * lunge;
                tiltX = lunge * 0.35;
                break;
              }
              case "warhorse_vault": {
                const vault = easeInOutQuad(p);
                posX = THREE.MathUtils.lerp(clashX, targetCoords.x, vault);
                posZ = THREE.MathUtils.lerp(clashZ, targetCoords.z, vault);
                posY = Math.sin(p * Math.PI) * 1.45;
                tiltX = (p - 0.5) * 0.45;
                break;
              }
              case "arcane_smite": {
                posX = clashX;
                posZ = clashZ;
                posY = Math.sin(p * Math.PI) * 0.55;
                scaleMult = 1 + Math.sin(p * Math.PI) * 0.1;
                flashIntensity = Math.sin(p * Math.PI) * 0.65;
                break;
              }
              case "hammer_quake": {
                const slam = p < 0.5 ? -0.25 * (p / 0.5) : ((p - 0.5) / 0.5) * 0.65;
                posX = clashX + dirX * slam;
                posZ = clashZ + dirZ * slam;
                posY = p < 0.5 ? (p / 0.5) * 0.65 : (1 - (p - 0.5) / 0.5) * 0.65;
                tiltX = p < 0.5 ? -0.28 : 0.32;
                break;
              }
              case "royal_nova": {
                posX = THREE.MathUtils.lerp(clashX, targetCoords.x, Math.max(0, p - 0.3));
                posZ = THREE.MathUtils.lerp(clashZ, targetCoords.z, Math.max(0, p - 0.3));
                posY = Math.sin(p * Math.PI) * 0.72;
                extraSpin = p * Math.PI * 2;
                flashIntensity = Math.sin(p * Math.PI) * 0.55;
                break;
              }
              case "sovereign_cleave": {
                posX = clashX + dirX * (p > 0.5 ? (p - 0.5) * 0.9 : -0.15);
                posZ = clashZ + dirZ * (p > 0.5 ? (p - 0.5) * 0.9 : -0.15);
                posY = p < 0.5 ? (p / 0.5) * 0.5 : (1 - (p - 0.5) / 0.5) * 0.5;
                scaleMult = 1 + (p < 0.6 ? p * 0.14 : 0.08);
                flashIntensity = p > 0.45 ? 0.5 : 0.15;
                break;
              }
            }
          } else {
            // Phase 3: Claim the conquered square heroically
            const p = easeOutCubic((t - 0.56) / 0.44);
            posX = THREE.MathUtils.lerp(
              activeMotion.archetype === "warhorse_vault" ? targetCoords.x : clashX,
              targetCoords.x,
              p
            );
            posZ = THREE.MathUtils.lerp(
              activeMotion.archetype === "warhorse_vault" ? targetCoords.z : clashZ,
              targetCoords.z,
              p
            );
            posY = Math.sin(p * Math.PI) * 0.16;
          }

          if (rawT >= 1) {
            completeActiveMotion();
          }
        } else if (isDefender) {
          if (t < 0.45) {
            // Brace for impact with subtle tremble
            posX = baseCoords.x + Math.sin(clock * 40) * 0.015 * t;
            posZ = baseCoords.z + Math.cos(clock * 38) * 0.015 * t;
          } else if (t < 0.62) {
            // Hitstop flash + knockback stagger
            const p = (t - 0.45) / 0.17;
            posX = baseCoords.x + dirX * p * 0.35;
            posZ = baseCoords.z + dirZ * p * 0.35;
            posY = Math.sin(p * Math.PI) * 0.22;
            tiltZ = p * 0.42;
            flashIntensity = 1.25;
            scaleMult = 1 - p * 0.25;
          } else {
            // Shattered into VFX shards!
            visible = false;
          }
        }
      } else if (!activeMotion.isDuel && isDefender && t > 0.72) {
        visible = false;
      }
    }

    groupRef.current.visible = visible;
    groupRef.current.position.set(posX, posY, posZ);
    standeeRef.current.rotation.y = yaw + extraSpin;
    standeeRef.current.rotation.x = tiltX;
    standeeRef.current.rotation.z = tiltZ;
    standeeRef.current.scale.setScalar(scaleMult);

    if (spriteMatRef.current) {
      spriteMatRef.current.emissiveIntensity = flashIntensity;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[baseCoords.x, 0, baseCoords.z]}
      onClick={(e) => {
        e.stopPropagation();
        selectSquare(piece.square);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {/* Sculpted 3D Metallic & Stone Pedestal */}
      <mesh
        position={[0, spec.pedestalHeight * 0.5, 0]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry
          args={[
            spec.pedestalRadius * 0.86,
            spec.pedestalRadius,
            spec.pedestalHeight,
            24,
          ]}
        />
        <meshStandardMaterial
          color={faction.pedestalColor}
          roughness={piece.color === "w" ? 0.42 : 0.36}
          metalness={piece.color === "w" ? 0.22 : 0.48}
        />
      </mesh>

      {/* Ornate upper plinth tier for major/royal pieces */}
      {spec.pedestalTier >= 2 && (
        <mesh
          position={[0, spec.pedestalHeight + 0.03, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry
            args={[
              spec.pedestalRadius * 0.72,
              spec.pedestalRadius * 0.82,
              0.06,
              24,
            ]}
          />
          <meshStandardMaterial
            color={faction.pedestalTrim}
            roughness={0.28}
            metalness={0.82}
          />
        </mesh>
      )}

      {/* Emissive Faction Energy Ring inset around base */}
      <mesh
        position={[0, spec.pedestalHeight * 0.35, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[spec.pedestalRadius * 0.94, 0.022, 10, 32]} />
        <meshStandardMaterial
          color={faction.ringEmissive}
          emissive={faction.ringEmissive}
          emissiveIntensity={isSelected ? 2.2 : 1.05}
          toneMapped={false}
        />
      </mesh>

      {/* 2.5D Custom Warrior Artwork Standee */}
      <group
        ref={standeeRef}
        position={[0, spec.pedestalHeight + (spec.pedestalTier >= 2 ? 0.04 : 0), 0]}
      >
        <mesh position={[0, spec.standeeHeight * 0.5 - 0.02, 0]} castShadow>
          <planeGeometry args={[spec.standeeWidth, spec.standeeHeight]} />
          <meshStandardMaterial
            ref={spriteMatRef}
            map={texture}
            alphaTest={0.35}
            side={THREE.DoubleSide}
            roughness={0.55}
            metalness={0.12}
            emissive={isSelected ? "#ffd578" : faction.vfxPrimary}
            emissiveIntensity={0}
          />
        </mesh>

        {/* Optional crisp tactical chess glyph above head */}
        {showPieceBadges && (
          <group position={[0, spec.standeeHeight + 0.14, 0]}>
            <mesh>
              <circleGeometry args={[0.14, 20]} />
              <meshBasicMaterial
                color={piece.color === "w" ? "#1e1a16" : "#180a0d"}
                transparent
                opacity={0.85}
              />
            </mesh>
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.18}
              color={piece.color === "w" ? "#ffe39c" : "#ff6b7a"}
              anchorX="center"
              anchorY="middle"
            >
              {spec.glyph}
            </Text>
          </group>
        )}
      </group>
    </group>
  );
}
