import type {ReactNode} from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import type {TransitionKind} from '../schema';
import {TRANSITION_FRAMES as T} from '../timing';
import {C, lerp, ramp, smooth} from '../theme';

const tornEdge = (() => {
  let d = 'M0,40';
  for (let i = 0; i <= 60; i++) d += ` L${i * 18},${6 + random(`koyak${i}`) * 26}`;
  return `${d} L1080,40 Z`;
})();

/** Bunga raya lima kelopak daripada logo The Patriots, sebagai bukaan. */
const flower = (r: number, turn: number) => {
  let d = '';
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const k = r * (0.72 + 0.28 * Math.abs(Math.cos((a * 5) / 2)));
    d += `${i ? 'L' : 'M'}${(540 + Math.cos(a - Math.PI / 2 + turn) * k).toFixed(1)},${(800 + Math.sin(a - Math.PI / 2 + turn) * k).toFixed(1)}`;
  }
  return `path("${d}Z")`;
};

const strokes = (p: number) => {
  const n = 6;
  const pts: string[] = [];
  const h = 100 / n;
  for (let i = 0; i < n; i++) {
    const q = Math.max(0, Math.min(1, p * 1.7 - i * 0.14));
    pts.push(`${q * 112}% ${i * h}%`, `${q * 104}% ${(i + 1) * h}%`);
  }
  return `polygon(0 0, ${pts.join(',')}, 0 100%)`;
};

/** `enter` = cara babak masuk; `exit` = gerakan babak ini semasa babak seterusnya masuk. */
export const SceneTransition: React.FC<{enter: TransitionKind; exit?: TransitionKind; frames: number; children: ReactNode}> = ({enter, exit, frames, children}) => {
  const frame = useCurrentFrame();
  const p = enter === 'potong' ? 1 : ramp(frame, 0, T, smooth);
  const q = exit ? ramp(frame, frames, T, smooth) : 0;
  let transform = '';
  let clipPath: string | undefined;
  if (p < 1) {
    if (enter === 'kertas') transform = `translateY(${(1 - p) * 104}%)`;
    if (enter === 'zum') {
      // Babak baharu datang sebagai kad kertas dari tengah ke arah kamera.
      transform = `scale(${Math.max(0.001, p)}) rotate(${(1 - p) * -7}deg)`;
    }
    if (enter === 'bunga') clipPath = flower(lerp(0, 1900, p * p), (1 - p) * 0.8);
    if (enter === 'sapu') clipPath = strokes(p);
  }
  if (q > 0) {
    if (exit === 'kertas') transform = `translateY(${-q * 14}%)`;
    if (exit === 'zum') transform = `scale(${lerp(1, 1.35, q)})`;
    if (exit === 'sapu') transform = `scale(${lerp(1, 1.06, q)})`;
  }
  return (
    <AbsoluteFill style={{transform: transform || undefined, clipPath}}>
      {enter === 'kertas' && p < 1 ? (
        <svg width={1080} height={41} style={{position: 'absolute', top: -40, filter: 'drop-shadow(0 -10px 12px rgba(28,21,18,.4))'}}>
          <path d={tornEdge} fill={C.clip} />
        </svg>
      ) : null}
      {enter === 'zum' && p < 1 ? <div style={{position: 'absolute', inset: -34, background: C.clip, boxShadow: '0 30px 90px rgba(28,21,18,.6)'}} /> : null}
      <AbsoluteFill style={{overflow: 'hidden'}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
