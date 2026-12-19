import React, { useMemo, useRef, useState } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Float, Html } from '@react-three/drei';
import * as THREE from 'three';

/** Ambient floating neural particles matching the futuristic cyan/blue/purple lighting */
export const NeuralParticles: React.FC<{ count?: number }> = ({ count = 260 }) => {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#22d3ee'),
      new THREE.Color('#3b82f6'),
      new THREE.Color('#a855f7'),
      new THREE.Color('#e0f2fe'),
    ];
    for (let i = 0; i < count; i++) {
      const r = 4.5 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.85;
      pos[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) + (Math.random() - 0.5) * 2;
      pos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta) - 2;
      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    return { positions: pos, colors: col };
  }, [count]);

  useFrame((_, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.025;
      pointsRef.current.rotation.x = Math.sin(Date.now() * 0.00012) * 0.04;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.075}
        vertexColors
        transparent
        opacity={0.78}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

/** Holographic neural brain backdrop plane using the user's uploaded neural-brain.jpg */
export const NeuralBrainBackdrop: React.FC<{
  position?: [number, number, number];
  scale?: [number, number, number];
  opacity?: number;
  unfoldProgress?: number;
}> = ({ position = [0, 0.4, -3.8], scale = [11.5, 6.5, 1], opacity = 0.85, unfoldProgress = 1 }) => {
  const texture = useLoader(THREE.TextureLoader, '/assets/neural-brain.jpg');
  const groupRef = useRef<THREE.Group>(null);
  const leftFlap = useRef<THREE.Mesh>(null);
  const rightFlap = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.position.y = position[1] + Math.sin(t * 0.5) * 0.1;
    }
    // Origami-style blueprint fold animation driven by unfoldProgress (0 -> 1)
    const fold = 1 - Math.min(1, Math.max(0, unfoldProgress));
    if (leftFlap.current) {
      leftFlap.current.rotation.y = fold * 1.15;
    }
    if (rightFlap.current) {
      rightFlap.current.rotation.y = -fold * 1.15;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Main seamless neural brain plane */}
      <mesh scale={scale}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={opacity * (0.25 + 0.75 * unfoldProgress)}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Subtle architectural blueprint grid frame echoing the video's origami fold */}
      <mesh ref={leftFlap} position={[-scale[0] * 0.25, 0, 0.08]}>
        <planeGeometry args={[scale[0] * 0.48, scale[1] * 0.94, 8, 5]} />
        <meshBasicMaterial
          color="#38bdf8"
          wireframe
          transparent
          opacity={0.08 + (1 - unfoldProgress) * 0.28}
        />
      </mesh>
      <mesh ref={rightFlap} position={[scale[0] * 0.25, 0, 0.08]}>
        <planeGeometry args={[scale[0] * 0.48, scale[1] * 0.94, 8, 5]} />
        <meshBasicMaterial
          color="#a855f7"
          wireframe
          transparent
          opacity={0.07 + (1 - unfoldProgress) * 0.28}
        />
      </mesh>
    </group>
  );
};

interface InteractiveStationProps {
  position: [number, number, number];
  label: string;
  subtitle?: string;
  onClick?: () => void;
  showLabelAlways?: boolean;
  interactive?: boolean;
}

/** OBJECT 1: Smart Planner — Futuristic holographic hourglass & chrono rings */
export const PlannerStation: React.FC<InteractiveStationProps> = ({
  position,
  label,
  subtitle,
  onClick,
  showLabelAlways = false,
  interactive = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const outerRing = useRef<THREE.Mesh>(null);
  const innerRing = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const speed = hovered ? 1.6 : 0.45;
    if (outerRing.current) outerRing.current.rotation.z += delta * speed * 0.6;
    if (innerRing.current) {
      innerRing.current.rotation.x += delta * speed * 0.8;
      innerRing.current.rotation.y += delta * speed * 0.4;
    }
    if (core.current) core.current.rotation.y += delta * speed * 0.5;
  });

  const active = hovered || showLabelAlways;

  return (
    <Float speed={1.8} rotationIntensity={0.2} floatIntensity={0.45}>
      <group
        position={position}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onClick?.();
        }}
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        scale={hovered ? 1.1 : 1}
      >
        {/* Outer chrono ring */}
        <mesh ref={outerRing}>
          <torusGeometry args={[1.15, 0.035, 16, 64]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#22d3ee"
            emissiveIntensity={hovered ? 2.4 : 1.0}
            roughness={0.2}
            metalness={0.8}
          />
        </mesh>
        {/* Tilted orbital ring */}
        <mesh ref={innerRing} rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.9, 0.025, 16, 48]} />
          <meshStandardMaterial
            color="#818cf8"
            emissive="#6366f1"
            emissiveIntensity={hovered ? 2.0 : 0.8}
            roughness={0.2}
            metalness={0.8}
          />
        </mesh>
        {/* Hourglass twin cones */}
        <group ref={core}>
          <mesh position={[0, 0.36, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.42, 0.68, 24]} />
            <meshPhysicalMaterial
              color="#0ea5e9"
              emissive="#0284c7"
              emissiveIntensity={hovered ? 1.3 : 0.45}
              transparent
              opacity={0.78}
              roughness={0.15}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, -0.36, 0]}>
            <coneGeometry args={[0.42, 0.68, 24]} />
            <meshPhysicalMaterial
              color="#38bdf8"
              emissive="#22d3ee"
              emissiveIntensity={hovered ? 1.4 : 0.5}
              transparent
              opacity={0.82}
              roughness={0.15}
              metalness={0.35}
            />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <octahedronGeometry args={[0.14]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={2.5} />
          </mesh>
        </group>

        {active && (
          <Html position={[0, -1.65, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
            <div className="glass-panel-strong whitespace-nowrap rounded-xl px-3.5 py-2 text-center border border-cyan-400/45 shadow-lg">
              <p className="font-display text-xs font-bold tracking-wide text-cyan-200">{label}</p>
              {subtitle && <p className="text-[10px] text-slate-300 mt-0.5">{subtitle}</p>}
            </div>
          </Html>
        )}
      </group>
    </Float>
  );
};

/** OBJECT 2: Language Matrix — Illuminated wireframe globe with orbiting script ring */
export const LanguageStation: React.FC<InteractiveStationProps> = ({
  position,
  label,
  subtitle,
  onClick,
  showLabelAlways = false,
  interactive = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const globeRef = useRef<THREE.Mesh>(null);
  const orbitRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const speed = hovered ? 1.2 : 0.35;
    if (globeRef.current) globeRef.current.rotation.y += delta * speed * 0.65;
    if (orbitRef.current) {
      orbitRef.current.rotation.z -= delta * speed * 0.45;
      orbitRef.current.rotation.x = Math.PI / 2.6;
    }
  });

  const active = hovered || showLabelAlways;

  return (
    <Float speed={1.5} rotationIntensity={0.18} floatIntensity={0.5}>
      <group
        position={position}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onClick?.();
        }}
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        scale={hovered ? 1.1 : 1}
      >
        <mesh ref={globeRef}>
          <icosahedronGeometry args={[0.92, 2]} />
          <meshStandardMaterial
            color="#a855f7"
            emissive="#7e22ce"
            emissiveIntensity={hovered ? 2.2 : 0.9}
            wireframe
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.62, 28, 28]} />
          <meshPhysicalMaterial
            color="#6d28d9"
            emissive="#a855f7"
            emissiveIntensity={hovered ? 1.1 : 0.42}
            transparent
            opacity={0.55}
            roughness={0.2}
            metalness={0.5}
          />
        </mesh>
        <mesh ref={orbitRef}>
          <torusGeometry args={[1.28, 0.028, 12, 64]} />
          <meshStandardMaterial
            color="#e879f9"
            emissive="#d946ef"
            emissiveIntensity={hovered ? 2.2 : 0.9}
          />
        </mesh>
        {/* Satellite language nodes */}
        {[0, 1, 2, 3].map((i) => {
          const angle = (i * Math.PI) / 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 1.28, Math.sin(angle) * 0.25, Math.sin(angle) * 1.28]}>
              <sphereGeometry args={[0.09, 14, 14]} />
              <meshStandardMaterial color="#f5d0fe" emissive="#22d3ee" emissiveIntensity={2.0} />
            </mesh>
          );
        })}

        {active && (
          <Html position={[0, -1.72, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
            <div className="glass-panel-strong whitespace-nowrap rounded-xl px-3.5 py-2 text-center border border-purple-400/45 shadow-lg">
              <p className="font-display text-xs font-bold tracking-wide text-purple-200">{label}</p>
              {subtitle && <p className="text-[10px] text-slate-300 mt-0.5">{subtitle}</p>}
            </div>
          </Html>
        )}
      </group>
    </Float>
  );
};

/** OBJECT 3: Document Vault — Futuristic encrypted safe cube with floating scanner plane */
export const VaultStation: React.FC<InteractiveStationProps> = ({
  position,
  label,
  subtitle,
  onClick,
  showLabelAlways = false,
  interactive = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const cubeRef = useRef<THREE.Group>(null);
  const scanLineRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (cubeRef.current) {
      cubeRef.current.rotation.y += delta * (hovered ? 1.0 : 0.3);
      cubeRef.current.rotation.x = Math.sin(t * 0.4) * 0.14;
    }
    if (scanLineRef.current) {
      scanLineRef.current.position.y = Math.sin(t * 1.8) * 0.65;
    }
  });

  const active = hovered || showLabelAlways;

  return (
    <Float speed={1.7} rotationIntensity={0.16} floatIntensity={0.42}>
      <group
        position={position}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onClick?.();
        }}
        onPointerOver={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        scale={hovered ? 1.1 : 1}
      >
        <group ref={cubeRef}>
          {/* Outer armored frame */}
          <mesh>
            <boxGeometry args={[1.38, 1.38, 1.38]} />
            <meshPhysicalMaterial
              color="#0f172a"
              metalness={0.85}
              roughness={0.18}
              transparent
              opacity={0.78}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[1.46, 1.46, 1.46]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#06b6d4"
              emissiveIntensity={hovered ? 2.2 : 0.75}
              wireframe
            />
          </mesh>
          {/* Glowing encrypted inner core */}
          <mesh>
            <octahedronGeometry args={[0.45]} />
            <meshStandardMaterial
              color="#34d399"
              emissive="#10b981"
              emissiveIntensity={hovered ? 2.6 : 1.1}
              roughness={0.2}
            />
          </mesh>
          {/* Horizontal scan laser bar */}
          <mesh ref={scanLineRef}>
            <boxGeometry args={[1.65, 0.04, 1.65]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={hovered ? 0.9 : 0.45} />
          </mesh>
        </group>

        {active && (
          <Html position={[0, -1.65, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
            <div className="glass-panel-strong whitespace-nowrap rounded-xl px-3.5 py-2 text-center border border-emerald-400/45 shadow-lg">
              <p className="font-display text-xs font-bold tracking-wide text-emerald-200">{label}</p>
              {subtitle && <p className="text-[10px] text-slate-300 mt-0.5">{subtitle}</p>}
            </div>
          </Html>
        )}
      </group>
    </Float>
  );
};

/** Subtle floating reflective hub platform beneath the three stations */
export const NeuralPlatform: React.FC = () => (
  <group position={[0, -2.1, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[2.6, 5.4, 72]} />
      <meshBasicMaterial color="#38bdf8" transparent opacity={0.1} side={THREE.DoubleSide} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
      <circleGeometry args={[5.8, 72]} />
      <meshBasicMaterial color="#020617" transparent opacity={0.45} side={THREE.DoubleSide} />
    </mesh>
    <gridHelper args={[16, 24, '#1e3a8a', '#0f172a']} position={[0, -0.06, 0]} />
  </group>
);
