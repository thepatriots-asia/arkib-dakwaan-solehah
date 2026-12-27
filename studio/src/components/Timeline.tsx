import {AbsoluteFill, interpolate} from 'remotion';
import type {SceneOf} from '../schema';
import {C, F, lerp, ramp, SAFE, smooth, CONTENT_WIDTH} from '../theme';
import {Paper, SceneTitle, useScene} from './base';

/** Garis masa menegak pada skala tahun sebenar; kamera mengikut mata pen. */
export const Timeline: React.FC<{scene: SceneOf<'timeline'>}> = ({scene}) => {
  const {frame, at} = useScene();
  const ev = scene.events;
  const first = ev[0]!.year;
  const minGap = Math.min(...ev.slice(1).map((e, i) => e.year - ev[i]!.year));
  const px = Math.max(330 / Math.max(minGap, 0.01), 900 / (ev[ev.length - 1]!.year - first));
  const Y = (year: number) => (year - first) * px;
  // Pen bergerak dari satu peristiwa ke peristiwa lain, dengan jeda untuk membaca.
  const n = ev.length;
  const begin = 0.08;
  const slot = (1 - begin) / n;
  const arrive = ev.map((_, i) => at(begin + slot * i));
  let year = first;
  for (let i = 1; i < n; i++) {
    const travel = Math.min(at(slot) * 0.55, 34);
    year = lerp(year, ev[i]!.year, ramp(frame, arrive[i]! - travel, travel, smooth));
  }
  const headScreen = interpolate(frame, [0, at(1)], [700, 800]);
  const cam = headScreen - Y(year);
  const X = SAFE.left + 150;
  const span = ev[n - 1]!.year - first;
  const minor = span <= 12 ? 1 : span <= 60 ? 5 : span <= 700 ? 10 : 100;
  const major = minor * 5;
  const ticks: number[] = [];
  for (let y = Math.ceil((first - span) / minor) * minor; y <= Math.max(ev[n - 1]!.year, 2030); y += minor) ticks.push(y);
  const mask = `linear-gradient(transparent ${scene.title ? 300 : 120}px, #000 ${scene.title ? 360 : 200}px, #000 ${SAFE.contentBottom - 20}px, transparent ${SAFE.contentBottom + 50}px)`;
  return (
    <Paper>
      <AbsoluteFill style={{maskImage: mask, WebkitMaskImage: mask}}>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        <g transform={`translate(0,${cam})`}>
          {ticks.map((y) => {
            const yy = Y(y);
            if (yy + cam < -40 || yy + cam > 1960) return null;
            const big = y % major === 0;
            return (
              <g key={y}>
                <line x1={X - (big ? 44 : 24)} x2={X} y1={yy} y2={yy} stroke={C.mute} strokeWidth={big ? 3 : 2} />
                {big ? (
                  <text x={X - 54} y={yy + 9} textAnchor="end" fontFamily={F.display} fontSize={26} fill={C.inkSoft}>
                    {y}
                  </text>
                ) : null}
              </g>
            );
          })}
          <line x1={X} x2={X} y1={-2500} y2={6000} stroke={C.mute} strokeWidth={3} />
          <line x1={X} x2={X} y1={0} y2={Y(year)} stroke={C.marun} strokeWidth={14} strokeLinecap="round" />
          {ev.map((e, i) => {
            const p = ramp(frame, arrive[i]! - 3, 12);
            return <circle key={i} cx={X} cy={Y(e.year)} r={20 * p} fill={C.marun} stroke={C.paper} strokeWidth={6} />;
          })}
          {/* mata pen */}
          <g transform={`translate(${X},${Y(year)})`}>
            <path d="M0,0 L-20,-46 Q0,-70 20,-46 Z M0,-8 L0,-40" fill={C.ink} stroke={C.paper} strokeWidth={3} />
          </g>
        </g>
      </svg>
      <div style={{position: 'absolute', left: 0, top: cam, width: 1080}}>
        {ev.map((e, i) => {
          const s = arrive[i]!;
          const p = ramp(frame, s, 16);
          const gone = i < n - 1 ? ramp(frame, arrive[i + 1]! - 10, 16) : 0;
          const prev = ev[i - 1];
          return (
            <div key={i}>
              {prev && Math.abs(e.year - prev.year) > minor ? (
                <div style={{position: 'absolute', left: X + 44, top: (Y(prev.year) + Y(e.year)) / 2 + 20, fontFamily: F.hand, fontWeight: 700, fontSize: 38, color: C.marun, opacity: ramp(frame, s - 14, 10), whiteSpace: 'nowrap'}}>
                  {e.year - prev.year} tahun
                </div>
              ) : null}
              <div style={{position: 'absolute', left: X + 56, top: Y(e.year) - 62, width: 1080 - SAFE.right - X - 56, opacity: p * lerp(1, 0.4, gone), transform: `translateX(${(1 - p) * 60}px)`}}>
                <div style={{fontFamily: F.display, fontWeight: 800, fontSize: 112, lineHeight: 1, letterSpacing: '-0.045em', color: C.marun}}>{e.year}</div>
                <div style={{fontFamily: F.display, fontWeight: 800, fontSize: 46, lineHeight: 1.12, color: C.ink, marginTop: 6}}>{e.title}</div>
                {e.date || e.text ? (
                  <div style={{fontFamily: F.display, fontSize: 32, lineHeight: 1.3, color: C.inkSoft, marginTop: 8}}>{[e.date, e.text].filter(Boolean).join(' · ')}</div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      </AbsoluteFill>
      {scene.title ? (
        <div style={{position: 'absolute', left: SAFE.left, top: SAFE.top}}>
          <SceneTitle text={scene.title} size={64} style={{width: CONTENT_WIDTH}} />
        </div>
      ) : null}
    </Paper>
  );
};
