import type { CSSProperties } from 'react';

/**
 * Decorative scene layers of the landing descent. Every particle is generated
 * once at module load from a seeded PRNG, so re-renders (language switch,
 * StrictMode) produce the same DOM instead of a new random sky.
 */

/** Small deterministic PRNG: same layout on every visit, stable across renders. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const rng = mulberry32(0x5e_af_10);
const rand = (min: number, max: number): number => min + rng() * (max - min);

const percent = (min: number, max: number, digits = 1): string =>
  `${rand(min, max).toFixed(digits)}%`;

const px = (min: number, max: number, digits = 0): string => `${rand(min, max).toFixed(digits)}px`;

const seconds = (min: number, max: number): string => `${rand(min, max).toFixed(1)}s`;

interface Particle {
  left: string;
  top?: string;
  bottom?: string;
  width: string;
  height: string;
  opacity?: string;
  delay: string;
  duration?: string;
  rotate?: string;
}

function particleStyle(particle: Particle): CSSProperties {
  return {
    left: particle.left,
    top: particle.top,
    bottom: particle.bottom,
    width: particle.width,
    height: particle.height,
    opacity: particle.opacity,
    animationDelay: particle.delay,
    animationDuration: particle.duration,
    transform: particle.rotate ? `rotate(${particle.rotate})` : undefined,
  };
}

const STARS: Particle[] = Array.from({ length: 60 }, () => {
  const size = px(1, 2.4, 1);
  return {
    left: percent(0, 100, 2),
    top: percent(0, 62, 2),
    width: size,
    height: size,
    opacity: rand(0.2, 0.85).toFixed(2),
    delay: `-${rand(0, 5).toFixed(2)}s`,
  };
});

const FIREFLIES: Particle[] = Array.from({ length: 16 }, () => ({
  left: percent(4, 96),
  top: percent(48, 88),
  width: '6px',
  height: '6px',
  delay: `-${rand(0, 10).toFixed(1)}s`,
  duration: seconds(7, 13),
}));

const BUBBLES: Particle[] = Array.from({ length: 22 }, () => {
  const size = px(3, 11, 1);
  return {
    left: percent(2, 98),
    width: size,
    height: size,
    delay: `-${rand(0, 12).toFixed(1)}s`,
    duration: seconds(6, 13),
  };
});

const ROOTS: Particle[] = Array.from({ length: 6 }, () => ({
  left: percent(4, 96),
  width: '2px',
  height: px(120, 380),
  delay: '0s',
  rotate: `${rand(-4, 4).toFixed(1)}deg`,
}));

const SPECKS: Particle[] = Array.from({ length: 26 }, () => ({
  left: percent(0, 100),
  top: percent(0, 100),
  width: '3px',
  height: '3px',
  delay: `-${rand(0, 16).toFixed(1)}s`,
  duration: seconds(9, 18),
}));

const SPORES: Particle[] = Array.from({ length: 18 }, () => ({
  left: percent(2, 98),
  width: '3px',
  height: '3px',
  delay: `-${rand(0, 14).toFixed(1)}s`,
  duration: seconds(8, 15),
}));

const blades = (): Particle[] =>
  Array.from({ length: 7 }, (_, index) => ({
    left: `${(8 + index * 13 + rand(-4, 4)).toFixed(1)}px`,
    width: px(2, 4, 1),
    height: px(150, 360),
    opacity: rand(0.55, 0.95).toFixed(2),
    delay: `-${rand(0, 6).toFixed(1)}s`,
    duration: seconds(5, 8),
  }));

const REEDS_LEFT = blades();
const REEDS_RIGHT = blades();

interface Lily extends Particle {
  flower: boolean;
}

const LILIES: Lily[] = Array.from({ length: 9 }, (_, index) => {
  const width = rand(46, 120);
  return {
    left: percent(3, 90),
    bottom: percent(1, 13),
    width: `${width.toFixed(0)}px`,
    height: `${((width * 40) / 120).toFixed(0)}px`,
    opacity: rand(0.65, 1).toFixed(2),
    delay: `-${rand(0, 6).toFixed(1)}s`,
    duration: seconds(5, 9),
    flower: index % 3 === 0,
  };
});

const cattails = (): Particle[] =>
  Array.from({ length: 4 }, () => {
    const scale = rand(1.15, 1.9);
    return {
      left: percent(2, 76),
      width: `${(40 * scale).toFixed(0)}px`,
      height: `${(220 * scale).toFixed(0)}px`,
      delay: `-${rand(0, 7).toFixed(1)}s`,
      duration: seconds(6, 9),
    };
  });

const CATTAILS_LEFT = cattails();
const CATTAILS_RIGHT = cattails();

function Stars() {
  return (
    <div className="stars">
      {STARS.map((star, index) => (
        <span key={index} style={particleStyle(star)} />
      ))}
    </div>
  );
}

function Fireflies() {
  return (
    <div className="fireflies">
      {FIREFLIES.map((firefly, index) => (
        <span key={index} className="ff" style={particleStyle(firefly)} />
      ))}
    </div>
  );
}

function Reeds({ side, blades: list }: Readonly<{ side: 'left' | 'right'; blades: Particle[] }>) {
  return (
    <div className={`reeds reeds-${side}`}>
      {list.map((blade, index) => (
        <span key={index} className="blade" style={particleStyle(blade)} />
      ))}
    </div>
  );
}

function Cattails({ side, stems }: Readonly<{ side: 'left' | 'right'; stems: Particle[] }>) {
  return (
    <div className={`cattails cattails-${side}`}>
      {stems.map((stem, index) => (
        <svg
          key={index}
          className="cattail"
          viewBox="0 0 40 220"
          preserveAspectRatio="xMidYMax meet"
          style={particleStyle(stem)}
        >
          <path
            d="M20 220 C17 150 22 100 25 40"
            stroke="#0a140c"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="20" y="24" width="10" height="40" rx="5" fill="#3f3120" />
          <path d="M21 30 q4 -8 8 0" stroke="#55452a" strokeWidth="1.5" fill="none" opacity="0.6" />
        </svg>
      ))}
    </div>
  );
}

function Lilies() {
  return (
    <div className="lilies">
      {LILIES.map((lily, index) => (
        <svg key={index} className="lily" viewBox="0 0 120 40" style={particleStyle(lily)}>
          <ellipse cx="60" cy="20" rx="56" ry="16" fill="#102a1a" />
          <path d="M60 20 L104 10 L96 20 L104 30 Z" fill="#0a130e" />
          <ellipse
            cx="60"
            cy="20"
            rx="56"
            ry="16"
            fill="none"
            stroke="#2a4632"
            strokeOpacity="0.55"
          />
          {lily.flower ? (
            <g opacity="0.5">
              <ellipse cx="60" cy="9" rx="6" ry="3" fill="#daf7a6" />
              <ellipse cx="55" cy="13" rx="4.5" ry="2.6" fill="#e8ffc0" />
              <ellipse cx="65" cy="13" rx="4.5" ry="2.6" fill="#e8ffc0" />
            </g>
          ) : null}
        </svg>
      ))}
    </div>
  );
}

/** Layer 0 — surface: stars, moon, fog, rays, fireflies, reeds, cattails, lilies. */
export function SurfaceScene() {
  return (
    <div className="scene" aria-hidden="true">
      <Stars />
      <div className="moon">
        <span className="moon-halo" />
        <span className="moon-disc" />
      </div>
      <div className="fog" />
      <div className="fog-banks">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
          <defs>
            <filter id="v3fogA" x="-15%" y="-15%" width="130%" height="130%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.004 0.014"
                numOctaves="4"
                seed="7"
                result="t"
              />
              <feColorMatrix in="t" type="saturate" values="0" result="g" />
              <feColorMatrix
                in="g"
                type="matrix"
                values="0 0 0 0 0.76  0 0 0 0 0.85  0 0 0 0 0.66  0 0 0 0.55 0"
              />
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <filter id="v3fogB" x="-15%" y="-15%" width="130%" height="130%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.009 0.03"
                numOctaves="3"
                seed="23"
                result="t"
              />
              <feColorMatrix in="t" type="saturate" values="0" result="g" />
              <feColorMatrix
                in="g"
                type="matrix"
                values="0 0 0 0 0.72  0 0 0 0 0.82  0 0 0 0 0.62  0 0 0 0.4 0"
              />
              <feGaussianBlur stdDeviation="4" />
            </filter>
            <linearGradient id="v3fadeY" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.16" stopColor="#ffffff" stopOpacity="0.2" />
              <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.4" />
              <stop offset="0.78" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <mask id="v3fogMask">
              <rect width="1440" height="900" fill="url(#v3fadeY)" />
            </mask>
          </defs>
          <g mask="url(#v3fogMask)">
            <rect
              x="-60"
              y="-220"
              width="1560"
              height="1340"
              filter="url(#v3fogA)"
              opacity="0.16"
            />
            <rect x="-60" y="200" width="1560" height="500" filter="url(#v3fogB)" opacity="0.1" />
          </g>
        </svg>
      </div>
      <img className="gfx gfx-rays" src="/gfx/light-rays.webp" alt="" />
      <div className="bokeh" />
      <Fireflies />
      <Reeds side="left" blades={REEDS_LEFT} />
      <Reeds side="right" blades={REEDS_RIGHT} />
      <Cattails side="left" stems={CATTAILS_LEFT} />
      <Cattails side="right" stems={CATTAILS_RIGHT} />
      <Lilies />
    </div>
  );
}

/** Layer 1 — water: bubbles rising past roots. */
export function WaterScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="bubbles">
        {BUBBLES.map((bubble, index) => (
          <span key={index} className="bubble" style={particleStyle(bubble)} />
        ))}
      </div>
      <div className="roots">
        {ROOTS.map((root, index) => (
          <span key={index} className="root" style={particleStyle(root)} />
        ))}
      </div>
    </div>
  );
}

/** Layer 2 — silt: caustics raster plus CSS caustics and drifting specks. */
export function SiltScene() {
  return (
    <div className="scene" aria-hidden="true">
      <img className="gfx gfx-caustics gfx-reveal" src="/gfx/caustics.webp" alt="" />
      <div className="caustics">
        <i />
        <i />
        <i />
      </div>
      <div className="specks">
        {SPECKS.map((speck, index) => (
          <span key={index} className="speck" style={particleStyle(speck)} />
        ))}
      </div>
    </div>
  );
}

/** Layer 3 — peat: spores rising towards the chest glow. */
export function PeatScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="spores">
        {SPORES.map((spore, index) => (
          <span key={index} className="spore" style={particleStyle(spore)} />
        ))}
      </div>
      <div className="chest-glow" />
    </div>
  );
}
