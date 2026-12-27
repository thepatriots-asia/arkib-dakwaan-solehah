import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, formatNumber, lerp, ramp, SAFE, settle, smooth} from '../theme';
import {CardField, ChartBank} from '../three/Dioramas';
import {Paper, Rich, SceneTitle, SHIP_PATH, useScene} from './base';

/** Bar melintang dari garis dasar sifar; satu bar ditekankan, selebihnya neutral. */
export const BarChart: React.FC<{scene: SceneOf<'bars'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const max = Math.max(...scene.items.map((i) => i.value));
  const n = scene.items.length;
  const top = 480;
  const row = Math.min(n <= 3 ? 230 : 170, (SAFE.contentBottom - top - (scene.stamp ? 330 : 0)) / n);
  const bar = Math.min(n <= 3 ? 110 : 58, row * 0.46);
  const stamp = say(scene.stamp?.cue, at(0.75));
  const plot = CONTENT_WIDTH - 150; // ruang untuk nilai di hujung bar
  return (
    <Paper>
      <div style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}}>
        <SceneTitle text={scene.title} />
        <div style={{fontFamily: F.display, fontSize: 32, color: C.inkSoft, marginTop: 14, opacity: ramp(frame, 12, 12)}}>{scene.unit}</div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left - 3, top: top - 8, width: 3, height: row * n * ramp(frame, 6, 18, smooth), background: C.ink}} />
      {scene.items.map((item, i) => {
        // Bar bukan sorotan masuk dahulu supaya sorotan menjadi jawapan.
        const order = item.highlight ? scene.items.filter((x) => !x.highlight).length : scene.items.slice(0, i).filter((x) => !x.highlight).length;
        const s = say(item.cue, at(0.08) + order * Math.min(6, at(0.35) / n) + (item.highlight ? 6 : 0));
        const p = ramp(frame, s, item.highlight ? 30 : 22, settle);
        const w = (item.value / max) * plot * p;
        return (
          <div key={item.name} style={{position: 'absolute', left: SAFE.left, top: top + i * row, width: CONTENT_WIDTH}}>
            <div style={{fontFamily: F.display, fontWeight: item.highlight ? 800 : 600, fontSize: item.highlight ? 42 : 36, lineHeight: 1.2, height: 52, color: C.ink, opacity: ramp(frame, item.cue ? 8 + i * 5 : s - 4, 10), marginLeft: 16}}>
              {item.name}
              {item.note ? <span style={{fontWeight: 400, fontSize: 26, color: C.inkSoft}}> {item.note}</span> : null}
            </div>
            {item.cue ? <div style={{position: 'absolute', left: 0, top: 52, width: plot * ramp(frame, 10 + i * 5, 20, smooth), height: bar, background: C.paperDeep, opacity: 0.55}} /> : null}
            <div style={{position: 'relative', display: 'flex', alignItems: 'center', gap: 18}}>
              <div style={{width: w, height: bar, background: item.highlight ? C.marun : C.mute, borderRadius: '0 5px 5px 0'}} />
              <div style={{fontFamily: F.display, fontWeight: 800, fontSize: item.highlight ? 58 : 40, lineHeight: 1, color: C.ink, opacity: ramp(frame, s, 6)}}>{formatNumber(item.value * p, scene.decimals)}</div>
            </div>
          </div>
        );
      })}
      {scene.tigaD && frame < stamp ? <ChartBank leave={stamp - 12} /> : null}
      {scene.stamp && frame >= stamp ? (
        <div style={{position: 'absolute', left: SAFE.left, top: top + row * n + 30, width: CONTENT_WIDTH, transform: `scale(${lerp(1.7, 1, ramp(frame, stamp, 9, smooth))}) rotate(-3deg)`, opacity: ramp(frame, stamp, 4), textAlign: 'center'}}>
          <span style={{display: 'inline-block', background: C.marun, color: C.clip, fontFamily: F.display, fontWeight: 800, fontSize: Math.min(170, (CONTENT_WIDTH - 60) / (scene.stamp.text.length * 0.6)), lineHeight: 1, letterSpacing: '-0.035em', padding: '26px 36px 36px', whiteSpace: 'nowrap'}}>{scene.stamp.text}</span>
        </div>
      ) : null}
    </Paper>
  );
};

/** Nombor besar yang bergerak dari nilai asal, dengan piktogram kiraan sebenar. */
export const BigNumber: React.FC<{scene: SceneOf<'number'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const kad = scene.pictogram?.shape === 'kad';
  // Nombor tiba pada nilai akhir tepat ketika disebut.
  const roll = ramp(frame, 4, scene.cue ? say(scene.cue, 48) : Math.min(48, at(0.35)), scene.cue ? smooth : settle);
  const value = lerp(scene.from, scene.value, roll);
  const count = scene.pictogram?.count ?? 0;
  const cols = kad ? 10 : count > 150 ? 20 : count > 60 ? 15 : 10;
  const rows = Math.ceil(count / cols);
  const gridTop = 690;
  const cell = CONTENT_WIDTH / cols;
  const rowH = Math.min(cell * 0.8, (kad ? 520 : 440) / Math.max(1, rows));
  const s0 = at(0.24);
  const s1 = at(0.6);
  const full = `${scene.prefix}${formatNumber(scene.value, scene.decimals)}${scene.suffix}`;
  const size = Math.min(270, (CONTENT_WIDTH / full.length) * 1.72);
  const takeTop = count ? gridTop + rows * rowH + 40 : 720;
  return (
    <Paper>
      <div style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}}>
        {scene.title ? <SceneTitle text={scene.title} size={56} /> : null}
        <div style={{fontFamily: F.display, fontWeight: 800, fontSize: size, lineHeight: 1, letterSpacing: '-0.05em', color: C.marun, marginTop: 24, marginLeft: -6, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'}}>
          {scene.prefix}
          {formatNumber(value, scene.decimals)}
          {scene.suffix}
        </div>
        <div style={{fontFamily: F.display, fontWeight: 600, fontSize: 40, lineHeight: 1.25, color: C.ink, marginTop: 16}}>
          <Rich text={scene.label} start={20} />
        </div>
      </div>
      {kad && scene.tigaD ? <CardField count={count} cols={cols} start={s0} end={s1} /> : <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {Array.from({length: count}, (_, i) => {
          const p = ramp(frame, s0 + (i / count) * (s1 - s0), 8);
          if (p <= 0) return null;
          const x = SAFE.left + ((i % cols) + 0.5) * cell;
          const y = gridTop + (Math.floor(i / cols) + 0.5) * rowH;
          if (kad) {
            // Kad kosong tanpa nama atau nombor: data peribadi tidak pernah ditunjukkan.
            return (
              <g key={i} opacity={p} transform={`translate(${x},${y - (1 - p) * 30}) rotate(${((i * 37) % 7) - 3})`}>
                <rect x={-36} y={-23} width={72} height={46} rx={6} fill={i % 3 ? C.ink : C.marun} />
                <rect x={-36} y={-14} width={72} height={9} fill={C.paper} opacity={0.35} />
                <rect x={-28} y={6} width={30} height={6} fill={C.paper} opacity={0.6} />
              </g>
            );
          }
          return <path key={i} d={SHIP_PATH} fill={C.ink} opacity={p} transform={`translate(${x - (1 - p) * 40},${y}) scale(${(cell / 48) * 1.05})`} />;
        })}
      </svg>}
      {scene.pictogram ? (
        <div style={{position: 'absolute', left: SAFE.left, top: gridTop - 66, fontFamily: F.display, fontSize: 32, color: C.inkSoft, opacity: ramp(frame, s0, 10)}}>
          {scene.pictogram.counter ? <Counter from={0} to={count} start={s0} length={s1 - s0} /> : null} {scene.pictogram.label}
        </div>
      ) : null}
      {scene.takeaway ? (
        <div style={{position: 'absolute', left: SAFE.left, top: takeTop, width: CONTENT_WIDTH, fontFamily: F.display, fontWeight: 800, fontSize: 64, lineHeight: 1.1, letterSpacing: '-0.02em', color: C.ink, opacity: ramp(frame, s1, 10), transform: `translateY(${(1 - ramp(frame, s1, 16)) * 40}px)`}}>
          <Rich text={scene.takeaway} start={s1 + 10} />
        </div>
      ) : null}
    </Paper>
  );
};

const Counter: React.FC<{from: number; to: number; start: number; length: number}> = ({from, to, start, length}) => {
  const {frame} = useScene();
  return <b style={{color: C.ink}}>{formatNumber(Math.round(lerp(from, to, ramp(frame, start, length, (n) => n))))}</b>;
};
