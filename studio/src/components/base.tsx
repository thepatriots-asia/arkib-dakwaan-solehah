import {createContext, useContext, type CSSProperties, type ReactNode} from 'react';
import {AbsoluteFill, Img, random, staticFile, useCurrentFrame} from 'remotion';
import type {Project} from '../schema';
import {parseRich, phraseFrame, type Cue} from '../captions';
import {C, F, ramp, settle, smooth} from '../theme';

export const asset = (file: string) => staticFile(`assets/${file}`);

type SceneInfo = {frames: number; assets: Project['assets']; start?: number; cues?: Cue[]};
export const SceneContext = createContext<SceneInfo>({frames: 1, assets: {}});

/** Bingkai babak semasa + pembantu masa. `at(0.3)` = bingkai pada 30% babak. */
export const useScene = () => {
  const frame = useCurrentFrame();
  const {frames, assets, start = 0, cues = []} = useContext(SceneContext);
  /** Bingkai apabila frasa narasi disebut; `fallback` jika tiada isyarat. */
  const say = (phrase: string | undefined, fallback: number) => {
    const f = phrase ? phraseFrame(cues, phrase) : undefined;
    return f === undefined ? fallback : Math.max(0, f - start - 3);
  };
  const image = (id: string) => {
    const a = assets[id];
    if (!a) throw new Error(`Aset "${id}" tiada dalam "assets" projek.`);
    return asset(a.file);
  };
  return {frame, frames, t: Math.min(1, frame / frames), at: (f: number) => Math.round(f * frames), image, say};
};

/** Permukaan kertas. Warna boleh berubah tetapi serat kertas sentiasa ada. */
export const Paper: React.FC<{color?: string; children?: ReactNode}> = ({color = C.paper, children}) => (
  <AbsoluteFill style={{backgroundColor: color}}>
    <Img src={asset('tekstur/kertas.jpg')} style={{position: 'absolute', width: '100%', height: '100%', mixBlendMode: 'multiply'}} />
    {children}
  </AbsoluteFill>
);

/** Teks dengan *penekanan* yang diserlah seperti pen penyerlah. */
export const Rich: React.FC<{text: string; start?: number; color?: string; strongColor?: string}> = ({text, start = 0, color = C.mark, strongColor}) => {
  const frame = useCurrentFrame();
  // Gabung perkataan bertanda yang bersebelahan supaya serlahan bersambung.
  const runs: {text: string; strong: boolean}[] = [];
  for (const w of parseRich(text)) {
    const last = runs[runs.length - 1];
    if (last && last.strong === w.strong) last.text += ` ${w.text}`;
    else runs.push({...w});
  }
  return (
    <>
      {runs.map((r, i) => (r.strong ? <span key={i} style={{...highlightStyle(color, ramp(frame, start, 16, smooth)), color: strongColor}}>{r.text}</span> : <span key={i}>{r.text} </span>))}
    </>
  );
};

export const highlightStyle = (color: string, p: number): CSSProperties => ({
  backgroundImage: `linear-gradient(${color}, ${color})`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0 62%',
  backgroundSize: `${p * 100}% 78%`,
  padding: '0 0.1em',
  marginLeft: '-0.02em',
  marginRight: '0.16em',
});

/** Tajuk babak: perkataan naik dari balik garis. */
export const SceneTitle: React.FC<{text: string; start?: number; color?: string; size?: number; strongBg?: string; style?: CSSProperties}> = ({
  text,
  start = 4,
  color = C.ink,
  size = 74,
  strongBg = C.mark,
  style,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{fontFamily: F.display, fontWeight: 800, fontSize: size, lineHeight: 1.08, letterSpacing: '-0.025em', color, textWrap: 'balance', ...style}}>
      {parseRich(text).map((w, i, all) => {
        const p = ramp(frame, start + i * 2, 16);
        const hl = ramp(frame, start + 14 + i * 2, 12, smooth);
        const gap = i < all.length - 1 ? '0.24em' : 0;
        return (
          <span key={i} style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.1em', marginBottom: '-0.1em', marginRight: w.strong && all[i + 1]?.strong ? 0 : gap}}>
            <span
              style={{
                display: 'inline-block',
                transform: `translateY(${(1 - p) * 110}%)`,
                ...(w.strong
                  ? {backgroundImage: `linear-gradient(${strongBg},${strongBg})`, backgroundRepeat: 'no-repeat', backgroundSize: `${hl * 100}% 80%`, backgroundPosition: '0 70%', padding: '0 0.12em', color: C.ink}
                  : {}),
              }}
            >
              {w.text}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** Anak panah lukisan tangan daripada (x1,y1) ke (x2,y2). */
export const HandArrow: React.FC<{x1: number; y1: number; x2: number; y2: number; bend?: number; start: number; color?: string; width?: number}> = ({
  x1,
  y1,
  x2,
  y2,
  bend = 0.22,
  start,
  color = C.marun,
  width = 7,
}) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, start, 14, smooth);
  const h = ramp(frame, start + 11, 7);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = (x1 + x2) / 2 - dy * bend;
  const cy = (y1 + y2) / 2 + dx * bend;
  const a = Math.atan2(y2 - cy, x2 - cx);
  const L = 30;
  const wing = (s: number) => `M${x2 + Math.cos(a + s) * -L * h},${y2 + Math.sin(a + s) * -L * h} L${x2},${y2}`;
  return (
    <g fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={p > 0 ? 1 : 0}>
      <path d={`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
      {h > 0 ? <path d={wing(0.5) + ' ' + wing(-0.55)} /> : null}
    </g>
  );
};

/** Bulatan pen yang tidak sempurna. */
export const HandCircle: React.FC<{cx: number; cy: number; r: number; start: number; color?: string; width?: number}> = ({cx, cy, r, start, color = C.marun, width = 7}) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, start, 18, smooth);
  const pts = Array.from({length: 27}, (_, i) => {
    const a = -2.2 + (i / 24) * Math.PI * 2;
    const k = r * (1 + 0.06 * Math.sin(a * 2 + 1) + (i / 26) * 0.09);
    return `${i ? 'L' : 'M'}${cx + Math.cos(a) * k * 1.06},${cy + Math.sin(a) * k * 0.94}`;
  }).join(' ');
  return <path d={pts} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />;
};

/** Poligon tepi koyak; ikut saiz semula jadi keratan. */
export const tornClip = (seed: string, depth = 8, nx = 32, ny = 12) => {
  const pts: string[] = [];
  const r = (k: string) => `${(random(`${seed}-${k}`) * depth).toFixed(1)}px`;
  const pc = (i: number, n: number) => `${((i / n) * 100).toFixed(2)}%`;
  for (let i = 0; i <= nx; i++) pts.push(`${pc(i, nx)} ${r(`t${i}`)}`);
  for (let i = 1; i < ny; i++) pts.push(`calc(100% - ${r(`r${i}`)}) ${pc(i, ny)}`);
  for (let i = nx; i >= 0; i--) pts.push(`${pc(i, nx)} calc(100% - ${r(`b${i}`)})`);
  for (let i = ny - 1; i >= 1; i--) pts.push(`${r(`l${i}`)} ${pc(i, ny)}`);
  return `polygon(${pts.join(',')})`;
};

/** Label kertas kecil untuk peta, gambar dan rajah. */
export const Tag: React.FC<{children: ReactNode; start?: number; dark?: boolean; size?: number; style?: CSSProperties}> = ({children, start = 0, dark, size = 34, style}) => {
  const frame = useCurrentFrame();
  const p = ramp(frame, start, 12, settle);
  return (
    <span
      style={{
        display: 'inline-block',
        fontFamily: F.display,
        fontWeight: 600,
        fontSize: size,
        lineHeight: 1.15,
        padding: '8px 16px 10px',
        color: dark ? C.clip : C.ink,
        background: dark ? C.marun : C.clip,
        boxShadow: '0 5px 14px rgba(28,21,18,.28)',
        clipPath: `inset(-20px ${(1 - p) * 100}% -20px -20px)`,
        whiteSpace: 'nowrap',
        opacity: p > 0 ? 1 : 0,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/** Siluet kapal dari atas, haluan ke arah +x. */
export const SHIP_PATH = 'M-16,-5 L9,-5 Q15,-4 18,0 Q15,4 9,5 L-16,5 Q-18,0 -16,-5 Z';
