import {random} from 'remotion';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, formatNumber, ramp, SAFE, settle, smooth} from '../theme';
import {HandArrow, Paper, Rich, SceneTitle, SHIP_PATH, Tag, useScene} from './base';

const coast = (x: number, y0: number, y1: number, dir: 1 | -1, seed: string, edge: number) => {
  const n = 16;
  let d = `M${edge},${y0}`;
  for (let i = 0; i <= n; i++) {
    const mid = 1 - Math.abs(i / n - 0.5) * 2;
    // Titik paling sempit tepat di tengah; pantai menjauh ke atas dan ke bawah.
    d += ` L${x - dir * ((1 - mid) ** 1.6 * 46 + (i === n / 2 ? 0 : 3 + random(`${seed}${i}`) * 9))},${y0 + ((y1 - y0) * i) / n}`;
  }
  return `${d} L${edge},${y1} Z`;
};

/** Dua lebar dilukis pada skala yang sama supaya beza terasa, bukan sekadar dibaca. */
export const ComparisonDiagram: React.FC<{scene: SceneOf<'compare'>}> = ({scene}) => {
  const {frame, at} = useScene();
  const max = Math.max(...scene.items.map((i) => i.value));
  const scale = 800 / max;
  const cx = 540;
  const H = 300;
  return (
    <Paper>
      <SceneTitle text={scene.title} size={62} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} />
      {scene.items.map((item, i) => {
        const s = at(i === 0 ? 0.06 : 0.4);
        const top = i === 0 ? 420 : 880;
        const open = ramp(frame, s, 28, smooth);
        const half = ((item.value * scale) / 2) * open + 540 * (1 - open);
        const y = top + 74;
        const mid = y + H / 2;
        const shipY = y + H + 60 - ((frame - s) * 3.4) % (H + 120);
        const dim = ramp(frame, s + 20, 14, smooth);
        const narrow = item.value * scale < 200;
        return (
          <div key={item.name} style={{opacity: ramp(frame, s, 8)}}>
            <svg width={1080} height={1920} style={{position: 'absolute'}}>
              <defs>
                <clipPath id={`c${i}`}>
                  <rect x={0} y={y} width={1080} height={H} />
                </clipPath>
              </defs>
              <g clipPath={`url(#c${i})`}>
                <rect x={0} y={y} width={1080} height={H} fill={C.sea} />
                <g transform={`translate(${narrow ? cx : cx + half * 0.62},${shipY}) rotate(-90) scale(1.5)`}>
                  <path d={SHIP_PATH} fill={C.clip} />
                </g>
                <path d={coast(cx - half, y, y + H, 1, `a${i}`, -20)} fill={C.land} stroke="#B9A888" strokeWidth={3} />
                <path d={coast(cx + half, y, y + H, -1, `b${i}`, 1100)} fill={C.land} stroke="#B9A888" strokeWidth={3} />
              </g>
              <g stroke={narrow ? C.marun : C.clip} strokeWidth={6} strokeLinecap="round" opacity={dim}>
                <line x1={cx - half * dim} x2={cx + half * dim} y1={mid} y2={mid} />
                <line x1={cx - half * dim} x2={cx - half * dim} y1={mid - 20} y2={mid + 20} />
                <line x1={cx + half * dim} x2={cx + half * dim} y1={mid - 20} y2={mid + 20} />
              </g>
              {narrow ? <HandArrow x1={cx + 190} y1={mid - 62} x2={cx + half + 16} y2={mid - 6} start={s + 26} bend={0.2} /> : null}
            </svg>
            <div style={{position: 'absolute', left: SAFE.left, top, width: CONTENT_WIDTH, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: F.display}}>
              <span style={{fontWeight: 800, fontSize: 46, color: C.ink}}>{item.name}</span>
              {item.stat ? (
                <span style={{fontWeight: 600, fontSize: 32, color: C.ink}}>
                  <Rich text={item.stat} start={at(0.72)} />
                </span>
              ) : null}
            </div>
            <div
              style={{
                position: 'absolute',
                left: narrow ? cx + 200 : cx - 200,
                width: narrow ? 260 : 400,
                textAlign: narrow ? 'left' : 'center',
                top: narrow ? mid - 128 : mid - 104,
                fontFamily: F.display,
                fontWeight: 800,
                fontSize: 74,
                letterSpacing: '-0.03em',
                color: narrow ? C.marun : C.clip,
                opacity: dim,
                whiteSpace: 'nowrap',
              }}
            >
              {formatNumber(item.value * dim, scene.decimals)} {scene.unit}
            </div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: SAFE.left, top: 1262, fontFamily: F.display, fontSize: 25, color: C.inkSoft, opacity: ramp(frame, at(0.45), 12)}}>{scene.footnote}</div>
    </Paper>
  );
};

export const ConceptDiagram: React.FC<{scene: SceneOf<'diagram'>}> = ({scene}) => (scene.kind === 'corong' ? <Funnel scene={scene} /> : <Chain scene={scene} />);

/** Aliran melalui laluan sempit; apabila tersekat, barisan terbentuk di hulu. */
const Funnel: React.FC<{scene: SceneOf<'diagram'>}> = ({scene}) => {
  const {frame, at} = useScene();
  const top = 330;
  const bottom = 1310;
  const gate = 860;
  const cx = 540;
  const half = (y: number) => 60 + 440 * Math.min(1, Math.abs(y - gate) / 420) ** 1.7;
  const edge = (side: 1 | -1) => {
    let d = `M${cx + side * 700},${top - 400}`;
    for (let y = top - 400; y <= 1960; y += 20) d += ` L${cx + side * half(y)},${y}`;
    return `${d} L${cx + side * 700},1960 Z`;
  };
  const lanes = 5;
  const speed = 5.2;
  const spacing = 74;
  const blockFrame = scene.blockAt === undefined ? Infinity : at(scene.blockAt);
  const ships = [];
  const rows = Math.ceil((frame * speed + 2000) / spacing) + 2;
  // Barisan k bermula di hulu dan bergerak ke bawah; k=0 yang paling hadapan.
  for (let k = 0; k < rows; k++) {
    const free = 1500 - k * spacing + frame * speed;
    let y = free;
    if (frame > blockFrame) {
      const atBlock = 1500 - k * spacing + blockFrame * speed;
      if (atBlock < gate - 30) {
        const firstQueued = Math.ceil((1500 + blockFrame * speed - (gate - 30)) / spacing);
        y = Math.min(free, gate - 50 - (k - firstQueued) * 46);
      }
    }
    if (y < -60 || y > 1980) continue;
    for (let l = 0; l < lanes; l++) {
      if ((k * 7 + l * 3) % 4 === 0) continue;
      const u = (l - (lanes - 1) / 2) / lanes;
      const w = half(y);
      const x = cx + u * w * 1.7;
      const dx = u * 1.7 * (half(y + 6) - w);
      ships.push(<path key={`${k}-${l}`} d={SHIP_PATH} fill={C.clip} transform={`translate(${x},${y + (random(`${k}${l}`) - 0.5) * 14}) rotate(${90 - (Math.atan2(dx, 6) * 180) / Math.PI}) scale(${0.62 + 0.5 * Math.min(1, w / 400)})`} />);
    }
  }
  const b = ramp(frame, blockFrame, 10);
  const labels = scene.labels;
  return (
    <Paper color={C.sea}>
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {ships}
        <path d={edge(1)} fill={C.land} stroke="#B9A888" strokeWidth={4} />
        <path d={edge(-1)} fill={C.land} stroke="#B9A888" strokeWidth={4} />
        {b > 0 ? (
          <g stroke={C.marun} strokeWidth={20} strokeLinecap="round">
            <line x1={cx - 74} x2={cx - 74 + 148 * b} y1={gate - 8} y2={gate - 8} />
          </g>
        ) : null}
        {b > 0 ? <HandArrow x1={cx + 230} y1={gate - 150} x2={cx + 92} y2={gate - 22} start={blockFrame + 4} /> : null}
      </svg>
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, padding: `${SAFE.top}px ${SAFE.right}px 70px ${SAFE.left}px`, background: `linear-gradient(${C.sea} 80%, ${C.sea}00)`}}>
        <SceneTitle text={scene.title} color={C.clip} size={66} />
      </div>
      {labels
        ? [
            {y: 540, i: 0},
            {y: gate + 40, i: 1},
            {y: 1230, i: 2},
          ].map(({y, i}) => (
            <div key={i} style={{position: 'absolute', left: i === 1 ? SAFE.left : cx, top: y, transform: i === 1 ? undefined : 'translateX(-50%)'}}>
              <Tag start={at(0.08 + i * 0.07)} size={36}>
                {labels[i]}
              </Tag>
            </div>
          ))
        : null}
      {b > 0 ? (
        <div style={{position: 'absolute', left: cx + 120, top: gate - 226}}>
          <Tag dark start={blockFrame + 2} size={44}>
            {scene.blockLabel}
          </Tag>
        </div>
      ) : null}
    </Paper>
  );
};

/** Rantai sebab → akibat, dilukis satu demi satu. */
const Chain: React.FC<{scene: SceneOf<'diagram'>}> = ({scene}) => {
  const {frame, at} = useScene();
  const steps = scene.steps ?? [];
  const n = steps.length;
  const top = 420;
  const h = Math.min(230, (SAFE.contentBottom - top) / n - 40);
  const gap = (SAFE.contentBottom - top - h * n) / Math.max(1, n - 1);
  const W = 640;
  const x = (i: number) => (i % 2 ? SAFE.left + CONTENT_WIDTH - W : SAFE.left);
  const s = (i: number) => at(0.08 + (0.76 * i) / n);
  return (
    <Paper>
      <SceneTitle text={scene.title} size={66} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} />
      {steps.map((st, i) => {
        const p = ramp(frame, s(i), 16, settle);
        const last = i === n - 1;
        return (
          <div key={i} style={{position: 'absolute', left: x(i), top: top + i * (h + gap), width: W, height: h, boxSizing: 'border-box', padding: '0 34px', display: 'flex', flexDirection: 'column', justifyContent: 'center', background: last ? C.marun : C.clip, color: last ? C.clip : C.ink, boxShadow: '0 10px 24px rgba(28,21,18,.2)', opacity: p, transform: `translateY(${(1 - p) * 50}px) rotate(${(i % 2 ? 1 : -1) * 0.7}deg)`}}>
            <div style={{fontFamily: F.display, fontWeight: 800, fontSize: 46, lineHeight: 1.1}}>{st.title}</div>
            {st.text ? <div style={{fontFamily: F.display, fontSize: 31, lineHeight: 1.25, marginTop: 8, opacity: 0.85}}>{st.text}</div> : null}
          </div>
        );
      })}
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {steps.slice(1).map((_, i) => {
          const down = i % 2 === 0;
          const x1 = down ? x(i) + W + 24 : x(i) - 24;
          const y1 = top + i * (h + gap) + h * 0.5;
          return <HandArrow key={i} x1={x1} y1={y1} x2={down ? x1 + 90 : x1 - 90} y2={top + (i + 1) * (h + gap) - 16} bend={down ? -0.3 : 0.3} start={s(i + 1) - 10} />;
        })}
      </svg>
    </Paper>
  );
};
