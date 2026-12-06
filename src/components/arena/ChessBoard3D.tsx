"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import type { Square } from "chess.js";
import * as THREE from "three";
import { ARENA_PRESETS } from "@/lib/arenas/arena-presets";
import {
  coordsToSquare,
  FILES,
  isLightSquare,
  RANKS,
  squareToCoords,
} from "@/lib/chess/engine";
import { useBattleStore } from "@/store/useBattleStore";

const ALL_SQUARES: Square[] = [];
for (let r = 0; r < 8; r++) {
  for (let f = 0; f < 8; f++) {
    ALL_SQUARES.push(coordsToSquare(f, r));
  }
}

function PulsingRune({
  x,
  z,
  color,
  innerRadius,
  outerRadius,
  speed = 3.2,
}: {
  x: number;
  z: number;
  color: string;
  innerRadius: number;
  outerRadius: number;
  speed?: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * speed) * 0.08;
    ref.current.scale.set(pulse, pulse, 1);
  });

  return (
    <mesh ref={ref} position={[x, 0.018, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[innerRadius, outerRadius, 32]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.92}
        toneMapped={false}
      />
    </mesh>
  );
}

export function ChessBoard3D() {
  const arenaId = useBattleStore((s) => s.arenaId);
  const selectedSquare = useBattleStore((s) => s.selectedSquare);
  const legalTargets = useBattleStore((s) => s.legalTargets);
  const captureTargets = useBattleStore((s) => s.captureTargets);
  const lastMove = useBattleStore((s) => s.lastMove);
  const hintMove = useBattleStore((s) => s.hintMove);
  const checkedKingSquare = useBattleStore((s) => s.status.checkedKingSquare);
  const selectSquare = useBattleStore((s) => s.selectSquare);

  const [hoveredSquare, setHoveredSquare] = useState<Square | null>(null);
  const preset = ARENA_PRESETS[arenaId];

  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const captureSet = useMemo(() => new Set(captureTargets), [captureTargets]);

  return (
    <group>
      {/* Heavy sculpted stone board slab & metallic trim frame (seated cleanly below tile tops to prevent z-fighting) */}
      <mesh position={[0, -0.21, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.76, 0.34, 8.76]} />
        <meshStandardMaterial
          color={preset.boardFrameColor}
          roughness={0.68}
          metalness={0.28}
        />
      </mesh>

      {/* Raised metallic border rails */}
      {[
        [0, 0.02, 4.28, 8.82, 0.07, 0.14],
        [0, 0.02, -4.28, 8.82, 0.07, 0.14],
        [4.28, 0.02, 0, 0.14, 0.07, 8.42],
        [-4.28, 0.02, 0, 0.14, 0.07, 8.42],
      ].map(([x, y, z, w, h, d], idx) => (
        <mesh key={idx} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={preset.boardTrimColor}
            roughness={0.34}
            metalness={0.78}
          />
        </mesh>
      ))}

      {/* Corner bronze/gold medallions */}
      {[
        [-4.28, -4.28],
        [4.28, -4.28],
        [-4.28, 4.28],
        [4.28, 4.28],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 0.045, cz]} castShadow>
          <cylinderGeometry args={[0.16, 0.19, 0.11, 6]} />
          <meshStandardMaterial
            color={preset.boardTrimColor}
            roughness={0.28}
            metalness={0.85}
          />
        </mesh>
      ))}

      {/* Engraved rank & file labels along border */}
      {FILES.map((file, i) => (
        <group key={file}>
          <Text
            position={[i - 3.5, 0.06, 4.28]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.14}
            color="#f5e6c8"
            anchorX="center"
            anchorY="middle"
          >
            {file.toUpperCase()}
          </Text>
          <Text
            position={[i - 3.5, 0.06, -4.28]}
            rotation={[-Math.PI / 2, 0, Math.PI]}
            fontSize={0.14}
            color="#f5e6c8"
            anchorX="center"
            anchorY="middle"
          >
            {file.toUpperCase()}
          </Text>
        </group>
      ))}
      {RANKS.map((rank, i) => (
        <group key={rank}>
          <Text
            position={[-4.28, 0.06, 3.5 - i]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.14}
            color="#f5e6c8"
            anchorX="center"
            anchorY="middle"
          >
            {rank}
          </Text>
          <Text
            position={[4.28, 0.06, 3.5 - i]}
            rotation={[-Math.PI / 2, 0, Math.PI]}
            fontSize={0.14}
            color="#f5e6c8"
            anchorX="center"
            anchorY="middle"
          >
            {rank}
          </Text>
        </group>
      ))}

      {/* 64 tactile marble/slate tiles */}
      {ALL_SQUARES.map((sq) => {
        const { x, z } = squareToCoords(sq);
        const light = isLightSquare(sq);
        const isSelected = selectedSquare === sq;
        const isLegal = legalSet.has(sq);
        const isCapture = captureSet.has(sq);
        const isLast = lastMove?.from === sq || lastMove?.to === sq;
        const isHint = hintMove?.from === sq || hintMove?.to === sq;
        const isCheckedKing = checkedKingSquare === sq;
        const isHovered = hoveredSquare === sq;

        let tileColor = light ? preset.lightTileColor : preset.darkTileColor;
        if (isLast) {
          tileColor = light ? "#d9c27e" : "#5c4a26";
        }
        if (isSelected) {
          tileColor = "#e6b95c";
        }
        if (isCheckedKing) {
          tileColor = "#b52130";
        }

        return (
          <group key={sq}>
            <mesh
              position={[x, -0.04, z]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                selectSquare(sq);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredSquare(sq);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                setHoveredSquare((curr) => (curr === sq ? null : curr));
                document.body.style.cursor = "auto";
              }}
            >
              <boxGeometry args={[0.96, 0.08, 0.96]} />
              <meshStandardMaterial
                color={tileColor}
                roughness={light ? 0.56 : 0.48}
                metalness={light ? 0.1 : 0.22}
                emissive={
                  isHovered
                    ? "#f5c56b"
                    : isCheckedKing
                      ? "#ff2233"
                      : isSelected
                        ? "#ffb84d"
                        : "#000000"
                }
                emissiveIntensity={
                  isCheckedKing ? 0.55 : isSelected ? 0.35 : isHovered ? 0.18 : 0
                }
              />
            </mesh>

            {/* Legal empty move glowing rune */}
            {isLegal && !isCapture && (
              <PulsingRune
                x={x}
                z={z}
                color="#ffd77a"
                innerRadius={0.14}
                outerRadius={0.23}
                speed={3.4}
              />
            )}

            {/* Legal capture target crimson crosshair ring */}
            {isCapture && (
              <PulsingRune
                x={x}
                z={z}
                color="#ff3850"
                innerRadius={0.34}
                outerRadius={0.44}
                speed={5.2}
              />
            )}

            {/* Selected friendly tile halo */}
            {isSelected && (
              <PulsingRune
                x={x}
                z={z}
                color="#ffe599"
                innerRadius={0.38}
                outerRadius={0.45}
                speed={2.4}
              />
            )}

            {/* Hint beacon */}
            {isHint && (
              <PulsingRune
                x={x}
                z={z}
                color="#34d399"
                innerRadius={0.3}
                outerRadius={0.41}
                speed={4.5}
              />
            )}

            {/* King in check danger ring */}
            {isCheckedKing && (
              <PulsingRune
                x={x}
                z={z}
                color="#ff2942"
                innerRadius={0.36}
                outerRadius={0.47}
                speed={6.5}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
