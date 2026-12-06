"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ARENA_PRESETS } from "@/lib/arenas/arena-presets";
import type { ArenaId } from "@/lib/supabase/types";

interface ArenaEnvironmentProps {
  arenaId: ArenaId;
}

function AmbientParticles({
  color,
  count,
  riseSpeed,
}: {
  color: string;
  count: number;
  riseSpeed: number;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, seeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const sd = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = 3.8 + ((i * 73) % 100) * 0.085;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = ((i * 19) % 100) * 0.09 - 1.2;
      pos[i * 3 + 2] = Math.sin(angle) * radius;

      sd[i * 3] = 0.6 + ((i * 37) % 100) * 0.01; // speed mult
      sd[i * 3 + 1] = (i * 1.7) % (Math.PI * 2); // phase
      sd[i * 3 + 2] = 0.15 + ((i * 29) % 100) * 0.005; // sway amp
    }
    return { positions: pos, seeds: sd };
  }, [count]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [positions]);

  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const attr = pointsRef.current.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) + delta * riseSpeed * seeds[i * 3];
      if (y > 8.2) y = -1.4;
      const x =
        positions[i * 3] + Math.sin(t * 0.7 + seeds[i * 3 + 1]) * seeds[i * 3 + 2];
      const z =
        positions[i * 3 + 2] +
        Math.cos(t * 0.6 + seeds[i * 3 + 1]) * seeds[i * 3 + 2];
      attr.setXYZ(i, x, y, z);
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color={color}
        size={0.11}
        transparent
        opacity={0.78}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export function ArenaEnvironment({ arenaId }: ArenaEnvironmentProps) {
  const preset = ARENA_PRESETS[arenaId];
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (ringRef.current) {
      const mat = ringRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.15 + Math.sin(state.clock.elapsedTime * 1.8) * 0.3;
    }
  });

  return (
    <>
      <color attach="background" args={[preset.background]} />
      <fog attach="fog" args={[preset.fogColor, preset.fogNear, preset.fogFar]} />

      {/* Balanced 3-point diorama lighting */}
      <hemisphereLight
        args={[preset.ambientColor, preset.fogColor, preset.ambientIntensity]}
      />
      <directionalLight
        position={[7.5, 13.5, 8.5]}
        intensity={preset.keyLightIntensity}
        color={preset.keyLightColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={2}
        shadow-camera-far={34}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
        shadow-bias={-0.0004}
      />
      <directionalLight
        position={[-8, 6.5, -7.5]}
        intensity={preset.rimLightIntensity * 1.25}
        color={preset.rimLightColor}
      />
      {/* Front-upper fill light so Obsidian Legion crimson armor relief gleams clearly */}
      <directionalLight
        position={[0, 7.5, -10]}
        intensity={0.95}
        color="#ffe2d6"
      />
      <pointLight
        position={[0, -1.6, 0]}
        intensity={2.4}
        distance={14}
        color={preset.underGlowColor}
      />

      {/* Sculpted outer ceremonial stone dais */}
      <group position={[0, -0.58, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[7.4, 8.2, 0.72, 8]} />
          <meshStandardMaterial
            color={preset.boardFrameColor}
            roughness={0.82}
            metalness={0.18}
          />
        </mesh>
        {/* Glowing rune ring inset around dais */}
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.365, 0]}>
          <ringGeometry args={[6.35, 6.58, 64]} />
          <meshStandardMaterial
            color={preset.underGlowColor}
            emissive={preset.underGlowColor}
            emissiveIntensity={1.25}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Distant dark floor abyss so camera pans never reveal clipping */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial
          color={preset.fogColor}
          roughness={0.95}
          metalness={0.05}
        />
      </mesh>

      <AmbientParticles
        color={preset.particleColor}
        count={preset.particleCount}
        riseSpeed={preset.particleRiseSpeed}
      />
    </>
  );
}
