import {AbsoluteFill, useCurrentFrame} from 'remotion';
import type {Cue, Word} from '../captions';
import {C, F, ramp, SAFE} from '../theme';

/** Paling banyak dua baris, sama panjang, supaya jalur memeluk teks. */
const balance = (words: Word[]): Word[][] => {
  const len = (ws: Word[]) => ws.reduce((n, w) => n + w.text.length + 1, -1);
  if (len(words) <= 32) return [words];
  let best = 1;
  for (let i = 1; i < words.length; i++) {
    const worst = (k: number) => Math.max(len(words.slice(0, k)), len(words.slice(k)));
    if (worst(i) < worst(best)) best = i;
  }
  return [words.slice(0, best), words.slice(best)];
};

/** Sari kata pada jalur kertas: terbaca di atas peta, gambar atau kertas. */
export const Subtitles: React.FC<{cues: Cue[]}> = ({cues}) => {
  const frame = useCurrentFrame();
  const cue = cues.find((c) => frame >= c.from && frame < c.to);
  if (!cue) return null;
  const p = ramp(frame, cue.from, 5);
  return (
    <div style={{position: 'absolute', left: SAFE.left, right: SAFE.right, bottom: 1920 - SAFE.subtitleBottom, textAlign: 'center', opacity: p, transform: `translateY(${(1 - p) * 10}px)`}}>
      <span style={{display: 'inline-block', maxWidth: '100%', boxSizing: 'border-box', background: C.ink, color: C.clip, fontFamily: F.display, fontWeight: 600, fontSize: 48, lineHeight: 1.22, padding: '12px 26px 16px'}}>
        {balance(cue.words).map((line, l) => (
          <div key={l}>
            {line.map((w, i) => (
              <span key={i} style={{color: w.strong ? C.mark : undefined}}>
                {w.text}{' '}
              </span>
            ))}
          </div>
        ))}
      </span>
    </div>
  );
};

export const SourceLabel: React.FC<{text: string; frames: number; plain?: boolean}> = ({text, frames, plain}) => {
  const frame = useCurrentFrame();
  const o = Math.min(ramp(frame, 8, 10), 1 - ramp(frame, frames - 6, 6));
  return (
    <div style={{position: 'absolute', left: SAFE.left, right: SAFE.right, top: SAFE.sourceY, textAlign: 'center', opacity: o}}>
      <span style={{display: 'inline-block', fontFamily: F.display, fontSize: 25, lineHeight: 1.25, color: C.ink, background: C.paper, padding: '5px 14px 7px'}}>
        {plain ? <b style={{fontWeight: 800}}>{text}</b> : <><b style={{fontWeight: 800}}>Sumber:</b> {text}</>}
      </span>
    </div>
  );
};

/** Panduan kawasan selamat untuk semakan (tidak dirender dalam video sebenar). */
export const Guides: React.FC = () => (
  <AbsoluteFill>
    <div style={{position: 'absolute', inset: `0 0 auto 0`, height: 130, background: 'rgba(255,0,0,.25)'}} />
    <div style={{position: 'absolute', inset: `auto 0 0 0`, height: 370, background: 'rgba(255,0,0,.25)'}} />
    <div style={{position: 'absolute', right: 0, top: 850, width: 120, height: 700, background: 'rgba(255,0,0,.25)'}} />
  </AbsoluteFill>
);
