"use client";

import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { squareToCoords } from "@/lib/chess/engine";
import { useBattleStore, type CameraPreset } from "@/store/useBattleStore";

function getPresetPosition(
  preset: CameraPreset,
  flipped: boolean
): [number, number, number] {
  const dir = flipped ? -1 : 1;
  switch (preset) {
    case "overhead":
      return [0, 11.4, dir * 3.4];
    case "cinematic":
      return [dir * 3.6, 5.2, dir * 8.4];
    case "warlord":
    default:
      return [0, 7.6, dir * 8.6];
  }
}

export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera } = useThree();

  const cameraPreset = useBattleStore((s) => s.cameraPreset);
  const boardFlipped = useBattleStore((s) => s.boardFlipped);
  const activeMotion = useBattleStore((s) => s.activeMotion);
  const phase = useBattleStore((s) => s.phase);

  const desiredPos = useRef(new THREE.Vector3(0, 7.6, 8.6));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.25, 0));
  const isTransitioning = useRef(true);

  useEffect(() => {
    const [x, y, z] = getPresetPosition(cameraPreset, boardFlipped);
    desiredPos.current.set(x, y, z);
    desiredTarget.current.set(0, 0.25, 0);
    isTransitioning.current = true;
  }, [cameraPreset, boardFlipped]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const damp = 1 - Math.exp(-5.5 * delta);

    // Dynamic duel camera swoop + impact shake!
    if (activeMotion && activeMotion.isDuel) {
      const t = Math.max(
        0,
        Math.min(1, (performance.now() - activeMotion.startedAt) / activeMotion.durationMs)
      );
      const targetCoords = squareToCoords(
        activeMotion.defenderSquare ?? activeMotion.to
      );
      const sideSign = boardFlipped ? -1 : 1;

      const swoopPos = new THREE.Vector3(
        targetCoords.x + sideSign * 2.3,
        3.25,
        targetCoords.z + sideSign * 3.85
      );
      const swoopTarget = new THREE.Vector3(targetCoords.x, 0.72, targetCoords.z);

      // Subtle screen shake right on impact frame (0.44 -> 0.58)
      if (t > 0.44 && t < 0.58) {
        const shake = (1 - (t - 0.44) / 0.14) * 0.14;
        swoopPos.x += Math.sin(state.clock.elapsedTime * 95) * shake;
        swoopPos.y += Math.cos(state.clock.elapsedTime * 82) * shake;
      }

      camera.position.lerp(swoopPos, damp * 1.15);
      controls.target.lerp(swoopTarget, damp * 1.25);
      controls.update();
      isTransitioning.current = true;
      return;
    }

    // Victory slow cinematic orbit on GAME_OVER
    if (phase === "GAME_OVER") {
      const angle = state.clock.elapsedTime * 0.22;
      const orbitPos = new THREE.Vector3(
        Math.sin(angle) * 9.2,
        6.4,
        Math.cos(angle) * 9.2
      );
      camera.position.lerp(orbitPos, damp * 0.5);
      controls.target.lerp(new THREE.Vector3(0, 0.4, 0), damp * 0.6);
      controls.update();
      return;
    }

    // Smooth return to chosen preset when preset changes or after a duel ends
    if (isTransitioning.current) {
      camera.position.lerp(desiredPos.current, damp);
      controls.target.lerp(desiredTarget.current, damp);
      controls.update();
      if (
        camera.position.distanceTo(desiredPos.current) < 0.08 &&
        controls.target.distanceTo(desiredTarget.current) < 0.05
      ) {
        isTransitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={5.2}
      maxDistance={16.5}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI / 2 - 0.14}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}
