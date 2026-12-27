import type {ReactNode} from 'react';
import {AbsoluteFill, random} from 'remotion';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, lerp, MONTHS, ramp, SAFE, settle, smooth} from '../theme';
import {Paper, Rich, SceneTitle, Tag, useScene} from './base';
import {PhotoStage, usePhotoCamera} from './Photo';
import {Contrast3D, Counter3D, Cutouts3D, Network3D, ShieldPhone, SplitObjects} from '../three/Dioramas';
import {Globe} from '../three/Globe';
import {WorldMap} from './WorldMap';

export const Title: React.FC<{text: string; color?: string; size?: number}> = ({text, color, size = 66}) => (
  <SceneTitle text={text} color={color} size={size} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} />
);
const shadow = 'drop-shadow(0 14px 16px rgba(28,21,18,.3))';

/** Ikon potongan kertas: gambar, video, tugasan. */
const CUT: Record<'gambar' | 'video' | 'tugasan', (f: number) => ReactNode> = {
  gambar: (f) => (
    <>
      <rect width={400} height={300} fill={C.clip} />
      <rect x={20} y={20} width={360} height={260} fill="#BFD3CF" />
      <circle cx={290} cy={90 - Math.sin(f / 18) * 8} r={34} fill={C.mark} />
      <path d="M20,280 L130,140 L215,235 L270,175 L380,280 Z" fill={C.sea} />
      <path d="M20,280 L90,220 L190,280 Z" fill={C.marun} />
    </>
  ),
  video: (f) => (
    <>
      <rect width={400} height={300} fill={C.ink} />
      {Array.from({length: 9}, (_, i) => (
        <g key={i} fill={C.paper}>
          <rect x={((i * 50 - f * 2) % 450 + 450) % 450 - 25} y={14} width={26} height={20} />
          <rect x={((i * 50 - f * 2) % 450 + 450) % 450 - 25} y={266} width={26} height={20} />
        </g>
      ))}
      <rect y={48} width={400} height={204} fill={C.sea} />
      <path d="M165,100 L255,150 L165,200 Z" fill={C.clip} />
    </>
  ),
  tugasan: (f) => (
    <>
      <rect x={60} width={280} height={320} fill={C.clip} />
      <rect x={90} y={34} width={150} height={20} fill={C.marun} />
      {Array.from({length: 7}, (_, i) => (
        <rect key={i} x={90} y={78 + i * 30} height={9} width={(i % 3 === 2 ? 140 : 220) * ramp(f, i * 4, 12, smooth)} fill={C.mute} />
      ))}
    </>
  ),
};

export const Cutouts: React.FC<{scene: SceneOf<'cutouts'>}> = ({scene}) => (scene.tigaD ? <Cutouts3D scene={scene} /> : <CutoutsFlat scene={scene} />);
const CutoutsFlat: React.FC<{scene: SceneOf<'cutouts'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const spots = [{x: 60, y: 420, r: -6}, {x: 470, y: 660, r: 5}, {x: 80, y: 900, r: -3}];
  return (
    <Paper>
      {scene.title ? <SceneTitle text={scene.title} size={104} start={-8} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} /> : null}
      {scene.items.map((it, i) => {
        const s = say(it.cue, at((i * 0.8) / scene.items.length));
        const p = ramp(frame, s, 14, settle);
        const {x, y, r} = spots[i]!;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, opacity: ramp(frame, s, 3), transform: `translateY(${(1 - p) * 380}px) rotate(${lerp(r * 6, r + Math.sin((frame + i * 30) / 26) * 1.2, p)}deg) scale(${lerp(1.3, 1, p)})`}}>
            <svg width={470} height={376} viewBox="0 0 400 320" style={{filter: shadow, overflow: 'hidden'}}>{CUT[it.icon](Math.max(0, frame - s))}</svg>
            <div style={{position: 'absolute', ...(i % 2 ? {right: 0} : {left: 16}), bottom: -20}}><Tag dark size={44} start={s + 6}>{it.label}</Tag></div>
          </div>
        );
      })}
    </Paper>
  );
};

const Building: React.FC<{x: number; y: number; w: number; p: number; hit: number}> = ({x, y, w, p, hit}) => {
  const col = hit > 0.5 ? C.marun : C.ink;
  return (
    <g transform={`translate(${x},${y + (1 - p) * 60}) scale(${w / 160})`} opacity={p}>
      <path d="M-80,-60 L0,-108 L80,-60 Z" fill={col} />
      {[-58, -20, 18].map((k) => <rect key={k} x={k} y={-50} width={40 - 14} height={78} fill={col} />)}
      <rect x={44} y={-50} width={0} height={0} />
      <rect x={-80} y={34} width={160} height={18} fill={col} />
      <circle cy={-78} r={9} fill={C.paper} />
    </g>
  );
};

/** Siluet neutral dan N bangunan yang dicapai satu demi satu. */
export const Network: React.FC<{scene: SceneOf<'network'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const Rajah = scene.tigaD ? Network3D : NetworkDiagram;
  if (!scene.map) return <Rajah scene={scene} from={0} />;
  // Peta dahulu, kemudian rajah naik sebagai helaian kertas dalam ayat yang sama.
  const {untilCue, ...mapScene} = scene.map;
  const Peta = scene.map.glob ? Globe : WorldMap;
  const cut = say(untilCue, at(0.45));
  const p = ramp(frame, cut, 16, smooth);
  return (
    <>
      {p < 1 ? <Peta scene={{id: scene.id, type: 'map', seconds: scene.seconds, routes: [], seaLabels: [], ...mapScene}} /> : null}
      {p > 0 ? <AbsoluteFill style={{transform: `translateY(${(1 - p) * 100}%)`, boxShadow: '0 -20px 40px rgba(0,0,0,.4)'}}><Rajah scene={scene} from={cut} /></AbsoluteFill> : null}
    </>
  );
};

const NetworkDiagram: React.FC<{scene: SceneOf<'network'>; from: number}> = ({scene, from}) => {
  const {frame, frames, at, say} = useScene();
  const s0 = Math.max(from + 10, say(scene.cue, at(0.3)));
  const each = Math.min(9, (frames - s0 - 24) / scene.count);
  const cols = 3;
  const pos = (i: number) => ({x: 190 + (i % cols) * 330, y: 850 + Math.floor(i / cols) * 172});
  const shown = Math.max(0, Math.min(scene.count, Math.floor((frame - s0) / each) + 1));
  const a = ramp(frame, from + 4, 16, settle);
  const hub = {x: 250, y: 560};
  return (
    <Paper>
      <SceneTitle text={scene.title} size={66} start={from + 4} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} />
      <svg width={1080} height={1920} style={{position: 'absolute'}}>
        {Array.from({length: scene.count}, (_, i) => {
          const q = pos(i);
          const p = ramp(frame, s0 + i * each - 6, 12, smooth);
          return <path key={i} d={`M${hub.x},${hub.y + 60} C${hub.x},${q.y - 180} ${q.x},${hub.y + 130} ${q.x},${q.y - 80}`} fill="none" stroke={C.marun} strokeWidth={4} strokeOpacity={0.55} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />;
        })}
        <g transform={`translate(${hub.x},${hub.y}) scale(${a})`}>
          <circle r={132} fill={C.paperDeep} />
          <clipPath id="siluet"><circle r={132} /></clipPath>
          <g clipPath="url(#siluet)" fill={C.ink}>
            <circle cy={-26} r={50} />
            <path d="M-104,140 Q-100,38 0,38 Q100,38 104,140 Z" />
          </g>
        </g>
        {Array.from({length: scene.count}, (_, i) => <Building key={i} {...pos(i)} w={148} p={ramp(frame, s0 + i * each, 12, settle)} hit={ramp(frame, s0 + i * each + 8, 6)} />)}
      </svg>
      <div style={{position: 'absolute', left: 420, top: 470, width: 530, fontFamily: F.display, color: C.ink}}>
        <div style={{fontWeight: 600, fontSize: 40, lineHeight: 1.2, opacity: a}}>{scene.actor}</div>
        {shown ? (
          <div style={{display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 10}}>
            <span style={{fontWeight: 800, fontSize: 150, lineHeight: 1, letterSpacing: '-0.05em', color: C.marun}}>{shown}</span>
            <span style={{fontWeight: 600, fontSize: 38, lineHeight: 1.1}}>{scene.countLabel}</span>
          </div>
        ) : null}
      </div>
    </Paper>
  );
};

/** Dua cara kerja: sasaran sedikit dan perlahan, lawan banyak dan serentak. Konsep sahaja. */
export const Contrast: React.FC<{scene: SceneOf<'contrast'>}> = ({scene}) => (scene.tigaD ? <Contrast3D scene={scene} /> : <ContrastFlat scene={scene} />);
const ContrastFlat: React.FC<{scene: SceneOf<'contrast'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const H = 400;
  return (
    <Paper>
      <Title text={scene.title} />
      {scene.items.map((it, i) => {
        const s = say(it.cue, at(i * 0.45 + 0.04));
        const p = ramp(frame, s, 16, settle);
        const top = 370 + i * (H + 34);
        const dark = i === 1;
        const f = Math.max(0, frame - s - 8);
        const hub = {x: 160, y: 262};
        const nodes = Array.from({length: it.targets}, (_, k) => {
          const cols = it.targets <= 4 ? 1 : 9;
          const rows = Math.ceil(it.targets / cols);
          const c = Math.floor(k / rows);
          return {x: cols === 1 ? 600 : 330 + c * (480 / Math.max(1, cols - 1)), y: 130 + ((k % rows) + 0.5) * (240 / rows) + (random(`n${k}`) - 0.5) * 14, order: cols === 1 ? k : c + random(`o${k}`)};
        });
        const step = 26 / it.speed;
        const line = dark ? C.mark : C.marun;
        const ink = dark ? C.clip : C.ink;
        return (
          <div key={i} style={{position: 'absolute', left: SAFE.left, top, width: CONTENT_WIDTH, height: H, background: dark ? C.marunDeep : C.clip, boxShadow: '0 12px 26px rgba(28,21,18,.22)', opacity: ramp(frame, s, 5), transform: `translateX(${(1 - p) * (i ? 500 : -500)}px)`}}>
            <div style={{position: 'absolute', left: 30, top: 22, right: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: F.display, color: ink}}>
              <span style={{fontWeight: 800, fontSize: 46}}>{it.name}</span>
              <span style={{fontWeight: 600, fontSize: 32}}>{it.text}</span>
            </div>
            <svg width={CONTENT_WIDTH} height={H} style={{position: 'absolute', left: 0, top: 0}}>
              {nodes.map((n, k) => {
                const q = ramp(f, n.order * step, Math.max(8, step), smooth);
                const hit = q >= 1;
                return (
                  <g key={k}>
                    <line x1={hub.x} y1={hub.y} x2={lerp(hub.x, n.x, q)} y2={lerp(hub.y, n.y, q)} stroke={line} strokeWidth={it.targets > 10 ? 2.5 : 5} strokeOpacity={0.75} />
                    <circle cx={n.x} cy={n.y} r={it.targets > 10 ? 13 : 26} fill={hit ? line : 'transparent'} stroke={hit ? line : C.mute} strokeWidth={4} />
                  </g>
                );
              })}
              {/* jam: kelajuan jarum mengikut nilai "speed" */}
              <circle cx={hub.x} cy={hub.y} r={86} fill={dark ? C.marun : C.paperDeep} stroke={ink} strokeWidth={6} />
              {Array.from({length: 12}, (_, k) => <line key={k} x1={hub.x} x2={hub.x} y1={hub.y - 74} y2={hub.y - 64} stroke={ink} strokeWidth={4} transform={`rotate(${k * 30} ${hub.x} ${hub.y})`} />)}
              <line x1={hub.x} y1={hub.y} x2={hub.x} y2={hub.y - 54} stroke={ink} strokeWidth={8} strokeLinecap="round" transform={`rotate(${f * it.speed * 2} ${hub.x} ${hub.y})`} />
              <line x1={hub.x} y1={hub.y} x2={hub.x} y2={hub.y - 34} stroke={ink} strokeWidth={8} strokeLinecap="round" transform={`rotate(${60 + f * it.speed * 0.17} ${hub.x} ${hub.y})`} />
              <circle cx={hub.x} cy={hub.y} r={9} fill={ink} />
            </svg>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: SAFE.left, top: 1250, fontFamily: F.display, fontSize: 28, color: C.inkSoft, opacity: ramp(frame, 14, 10)}}>{scene.footnote}</div>
    </Paper>
  );
};

/** Papan tahap yang berpusing daripada satu tahap ke tahap baharu, seperti papan lapangan terbang. */
export const ThreatLevel: React.FC<{scene: SceneOf<'level'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const s = say(scene.cue, at(0.22));
  const n = Math.max(scene.from.length, scene.to.length);
  const cw = (CONTENT_WIDTH - 60) / n;
  const c = say(scene.card?.cue, at(0.5));
  const cp = ramp(frame, c, 16, settle);
  const done = ramp(frame, s + n * 3 + 10, 12, smooth);
  return (
    <Paper>
      <Title text={scene.title} />
      <div style={{position: 'absolute', left: SAFE.left, top: 440, width: CONTENT_WIDTH, height: 250, boxSizing: 'border-box', background: lerp(0, 1, done) > 0.5 ? C.marun : C.ink, padding: '34px 30px', display: 'flex', justifyContent: 'center', gap: 6, boxShadow: '0 16px 34px rgba(28,21,18,.35)', transform: `scale(${1 + 0.04 * Math.sin(done * Math.PI)})`}}>
        {Array.from({length: n}, (_, i) => {
          const f = frame - s - i * 3;
          const flips = 3;
          const k = Math.min(flips, Math.max(0, f / 5));
          const a = scene.from.padEnd(n)[i]!;
          const b = scene.to.padStart(Math.floor((n + scene.to.length) / 2)).padEnd(n)[i]!;
          const mid = 'KSWDAER'[(i * 3 + Math.floor(k)) % 7]!;
          const ch = k < 0.5 ? a : k > flips - 0.5 ? b : mid;
          const fold = k >= flips || k <= 0 ? 1 : Math.abs(Math.cos(k * Math.PI));
          return (
            <span key={i} style={{width: cw - 6, height: 182, background: 'rgba(251,247,238,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.display, fontWeight: 800, fontSize: Math.min(120, cw * 1.15), color: C.clip, transform: `scaleY(${fold})`}}>
              {ch}
            </span>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: SAFE.left, top: 722, width: CONTENT_WIDTH, display: 'flex', justifyContent: 'space-between', fontFamily: F.display, fontWeight: 600, fontSize: 34, color: C.ink, opacity: done}}>
        <span>Sebelum ini: {scene.from}</span>
        <span>{scene.date}</span>
      </div>
      {scene.card ? (
        <div style={{position: 'absolute', left: SAFE.left, top: 850, width: CONTENT_WIDTH, boxSizing: 'border-box', padding: '40px 44px 46px', background: C.clip, borderTop: `12px solid ${C.marun}`, boxShadow: '0 16px 34px rgba(28,21,18,.25)', opacity: ramp(frame, c, 5), transform: `translateY(${(1 - cp) * 300}px) rotate(${lerp(5, -0.8, cp)}deg)`}}>
          <div style={{fontFamily: F.display, fontSize: 32, color: C.inkSoft}}>{scene.card.heading}</div>
          <div style={{fontFamily: F.display, fontWeight: 800, fontSize: 54, lineHeight: 1.14, letterSpacing: '-0.02em', color: C.ink, marginTop: 14}}>
            <Rich text={scene.card.text} start={c + 16} />
          </div>
        </div>
      ) : null}
    </Paper>
  );
};

/** Skrin belah: akses perkhidmatan di kiri, kedudukan kewangan di kanan. */
export const SplitScreen: React.FC<{scene: SceneOf<'split'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const l = say(scene.left.cue, -12);
  const r = say(scene.right.cue, at(0.25));
  const m = say(scene.messageCue, r + 24);
  const q = say(scene.statement?.cue, at(0.6));
  const lp = ramp(frame, l, 18, settle);
  const rp = ramp(frame, r, 18, settle);
  const qp = ramp(frame, q, 16, settle);
  const spin = (frame * 7) % 360;
  const flat = !scene.tigaD;
  const label = (text: string, color: string) => <div style={{position: 'absolute', left: 0, right: 0, top: 176, textAlign: 'center', fontFamily: F.display, fontWeight: 800, fontSize: 42, lineHeight: 1.1, color, padding: '0 26px'}}>{text}</div>;
  return (
    <Paper>
      <div style={{position: 'absolute', left: 0, top: 0, width: 540, height: 1920, background: C.sea, transform: `translateX(${(1 - lp) * -100}%)`}}>
        {label(scene.left.label, C.clip)}
        {flat ? <><svg width={540} height={1920} style={{position: 'absolute'}}>
          <g transform="translate(290,540)" style={{filter: shadow}}>
            <rect x={-135} y={-240} width={270} height={480} rx={34} fill={C.ink} />
            <rect x={-117} y={-216} width={234} height={432} rx={18} fill={C.paper} />
            <rect x={-36} y={-206} width={72} height={12} rx={6} fill={C.ink} />
            <g transform="translate(0,-74)" fill="none" strokeWidth={13}>
              <circle r={48} stroke={C.paperDeep} />
              <path d="M0,-48 A48,48 0 0 1 48,0" stroke={C.marun} strokeLinecap="round" transform={`rotate(${spin})`} />
            </g>
          </g>
        </svg>
        <div style={{position: 'absolute', left: 183, width: 214, top: 552, textAlign: 'center', fontFamily: F.display, fontWeight: 600, fontSize: 29, lineHeight: 1.2, color: C.ink}}>{scene.left.screen}</div></> : null}
      </div>
      <div style={{position: 'absolute', left: 540, top: 0, width: 540, height: 1920, transform: `translateX(${(1 - rp) * 100}%)`}}>
        {label(scene.right.label, C.ink)}
        {flat ? <svg width={540} height={1920} style={{position: 'absolute'}}>
          <Building x={225} y={530} w={330} p={rp} hit={0} />
        </svg> : null}
        {scene.right.records.map((t, i) => {
          const p = ramp(frame, r + 12 + i * 8, 14, settle);
          return (
            <div key={t} style={{position: 'absolute', left: 60, width: 330, top: 660 + i * 62, boxSizing: 'border-box', padding: '9px 20px 11px', background: C.clip, borderLeft: `10px solid ${C.marun}`, boxShadow: '0 6px 14px rgba(28,21,18,.18)', fontFamily: F.display, fontWeight: 600, fontSize: 29, lineHeight: 1.1, color: C.ink, opacity: p, transform: `translateY(${(1 - p) * 40}px)`}}>
              {t}
            </div>
          );
        })}
      </div>
      {flat ? null : <SplitObjects screen={scene.left.screen} left={lp} right={rp} />}
      <div style={{position: 'absolute', left: SAFE.left - 30, top: 868, width: 1080 - 2 * (SAFE.left - 30), background: C.marun, color: C.clip, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26, padding: '20px 0 26px', fontFamily: F.display, fontWeight: 800, fontSize: 50, lineHeight: 1.04, letterSpacing: '-0.02em', textAlign: 'center', opacity: ramp(frame, m, 4), transform: `scale(${lerp(1.35, 1, ramp(frame, m, 10, smooth))}) rotate(-1.5deg)`, boxShadow: '0 16px 34px rgba(28,21,18,.35)'}}>
        <span style={{width: 370}}>{scene.message[0]}</span>
        <span style={{fontSize: 130, lineHeight: 0.8, color: C.mark}}>≠</span>
        <span style={{width: 370}}>{scene.message[1]}</span>
      </div>
      {scene.statement ? (
        <div style={{position: 'absolute', left: SAFE.left, top: 1070, width: CONTENT_WIDTH, boxSizing: 'border-box', background: C.clip, padding: '26px 36px 28px', boxShadow: '0 16px 34px rgba(28,21,18,.3)', opacity: ramp(frame, q, 5), transform: `translateY(${(1 - qp) * 240}px)`}}>
          <div style={{fontFamily: F.news, fontWeight: 600, fontSize: 46, lineHeight: 1.14, color: C.ink}}><Rich text={scene.statement.text} start={q + 14} /></div>
          <div style={{fontFamily: F.display, fontSize: 28, color: C.inkSoft, marginTop: 12}}>{scene.statement.attribution}</div>
        </div>
      ) : null}
    </Paper>
  );
};

/** Senarai pemulihan: tanda dakwat hanya pada perkara yang disahkan pulih. */
export const Checklist: React.FC<{scene: SceneOf<'checklist'>}> = ({scene}) => {
  const {frame, at} = useScene();
  const n = scene.items.length;
  const h = Math.min(170, 780 / n);
  return (
    <Paper>
      <Title text={scene.title} />
      {scene.items.map((it, i) => {
        const s = at(0.08 + (0.62 * i) / n);
        const p = ramp(frame, s, 14, settle);
        const k = ramp(frame, s + 10, 12, smooth);
        const y = 420 + i * h;
        return (
          <div key={it.text} style={{position: 'absolute', left: SAFE.left, top: y, width: CONTENT_WIDTH, height: h - 18, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 28, padding: '0 30px', background: it.done ? C.clip : 'transparent', border: it.done ? 'none' : `4px dashed ${C.mute}`, boxShadow: it.done ? '0 8px 20px rgba(28,21,18,.16)' : 'none', opacity: p, transform: `translateX(${(1 - p) * 160}px)`}}>
            <svg width={76} height={76} viewBox="0 0 76 76" style={{flexShrink: 0}}>
              <rect x={6} y={6} width={64} height={64} fill="none" stroke={it.done ? C.ink : C.mute} strokeWidth={6} />
              {it.done ? <path d="M18,40 L34,56 L68,8" fill="none" stroke={C.marun} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} opacity={k > 0 ? 1 : 0} /> : null}
            </svg>
            <div style={{fontFamily: F.display, color: C.ink}}>
              <div style={{fontWeight: 800, fontSize: 44, lineHeight: 1.1}}>{it.text}</div>
              {it.date ? <div style={{fontSize: 30, color: C.inkSoft, marginTop: 4}}>{it.date}</div> : null}
            </div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: SAFE.left, top: 1236, fontFamily: F.display, fontSize: 29, color: C.inkSoft, opacity: ramp(frame, 12, 10)}}>{scene.asOf}</div>
    </Paper>
  );
};

/** Kalendar sebulan; julat tarikh dibulatkan apabila disebut. */
export const CalendarMarks: React.FC<{scene: SceneOf<'calendar'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const [y, m] = scene.month.split('-').map(Number) as [number, number];
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cw = CONTENT_WIDTH / 7;
  const ch = 96;
  const top = 480;
  const starts = scene.marks.map((k, i) => say(k.cue, at(0.05 + (0.8 * i) / scene.marks.length)));
  const listTop = top + Math.ceil((lead + days) / 7) * ch + 34;
  return (
    <Paper>
      <Title text={scene.title} size={62} />
      <div style={{position: 'absolute', left: SAFE.left, top: 330, width: CONTENT_WIDTH, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: F.display, color: C.ink}}>
        <span style={{fontWeight: 800, fontSize: 54}}>{MONTHS[m - 1]} {y}</span>
      </div>
      {['A', 'I', 'S', 'R', 'K', 'J', 'S'].map((d, i) => (
        <div key={i} style={{position: 'absolute', left: SAFE.left + i * cw, top: 414, width: cw, textAlign: 'center', fontFamily: F.display, fontWeight: 600, fontSize: 28, color: C.inkSoft}}>{d}</div>
      ))}
      {Array.from({length: days}, (_, i) => {
        const cell = i + lead;
        const d = i + 1;
        const k = scene.marks.findIndex((x) => d >= x.from && d <= x.to);
        const p = k < 0 ? 0 : ramp(frame, starts[k]! + (d - scene.marks[k]!.from) * 3, 10, settle);
        const a = ramp(frame, 2 + i * 0.5, 8);
        return (
          <div key={d} style={{position: 'absolute', left: SAFE.left + (cell % 7) * cw + 5, top: top + Math.floor(cell / 7) * ch + 4, width: cw - 10, height: ch - 8, background: C.clip, opacity: a}}>
            <div style={{position: 'absolute', inset: 0, background: C.marun, transform: `scale(${p})`}} />
            <div style={{position: 'relative', textAlign: 'center', lineHeight: `${ch - 12}px`, fontFamily: F.display, fontWeight: p > 0.5 ? 800 : 400, fontSize: 40, color: p > 0.5 ? C.clip : C.ink}}>{d}</div>
          </div>
        );
      })}
      {scene.marks.map((k, i) => {
        const p = ramp(frame, starts[i]! + 5, 14, settle);
        return (
          <div key={i} style={{position: 'absolute', left: SAFE.left, top: listTop + i * 82, width: CONTENT_WIDTH, display: 'flex', alignItems: 'baseline', gap: 24, fontFamily: F.display, color: C.ink, opacity: p, transform: `translateX(${(1 - p) * 80}px)`}}>
            <b style={{fontWeight: 800, fontSize: 44, color: C.marun, width: 150, flexShrink: 0}}>{k.from === k.to ? k.from : `${k.from}–${k.to}`}</b>
            <span style={{fontWeight: 600, fontSize: 35, lineHeight: 1.1}}>{k.label}</span>
          </div>
        );
      })}
    </Paper>
  );
};

const Person: React.FC<{x: number; y: number; s: number; body: string; head: string; sway?: number}> = ({x, y, s, body, head, sway = 0}) => (
  <g transform={`translate(${x},${y}) scale(${s}) rotate(${sway})`}>
    <path d="M-62,150 L-58,30 Q-54,-22 0,-22 Q54,-22 58,30 L62,150 Z" fill={body} />
    <circle cy={-66} r={40} fill={head} />
  </g>
);

/** Kaunter cawangan pada waktu petang: ilustrasi, atau gambar sebenar jika ada. */
export const PeopleCounter: React.FC<{scene: SceneOf<'people'>}> = ({scene}) => {
  const {image} = useScene();
  const cam = usePhotoCamera([{at: 0, x: 0.5, y: 0.5, zoom: 1.05}, {at: 1, x: 0.5, y: 0.45, zoom: 1.25}]);
  if (scene.image) {
    return (
      <PhotoStage src={image(scene.image)} cam={cam} shade={0.35}>
        <Title text={scene.title} color={C.clip} />
      </PhotoStage>
    );
  }
  return scene.tigaD ? <Counter3D scene={scene} /> : <CounterArt scene={scene} />;
};
const CounterArt: React.FC<{scene: SceneOf<'people'>}> = ({scene}) => {
  const {frame, t} = useScene();
  const z = 1 + t * 0.07;
  const lamp = ramp(frame, 6, 24, smooth);
  const skin = ['#B98463', '#8F5E43', '#CB9A78'];
  return (
    <Paper color={C.sea}>
      <AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: '50% 45%'}}>
        <svg width={1080} height={1920} style={{position: 'absolute'}}>
          {/* cahaya hangat dari kaunter */}
          <rect x={90} y={470} width={900} height={520} fill={C.ink} />
          <rect x={90} y={470} width={900} height={520} fill="#F2C896" opacity={lamp} />
          <rect x={90} y={470} width={900} height={96} fill={C.marun} />
          {[270, 540, 810].map((x, i) => (
            <g key={x}>
              <Person x={x} y={820} s={1.12} body={[C.marunDeep, C.sea, C.marunDeep][i]!} head={skin[i]!} sway={Math.sin((frame + i * 25) / 22) * 1.6} />
              {i === 1 ? <path d="M494,752 Q492,694 540,692 Q588,694 586,752 L600,812 L480,812 Z" fill={C.clip} /> : null}
              {i === 1 ? <circle cx={540} cy={750} r={33} fill={skin[1]} /> : null}
            </g>
          ))}
          <rect x={50} y={930} width={980} height={150} fill="#7A4B33" />
          <rect x={50} y={930} width={980} height={18} fill="#9A6447" />
          {[405, 675].map((x) => <rect key={x} x={x} y={566} width={10} height={364} fill={C.ink} opacity={0.25} />)}
        </svg>
        <div style={{position: 'absolute', left: 90, width: 900, top: 488, textAlign: 'center', fontFamily: F.display, fontWeight: 800, fontSize: 44, color: C.clip}}>{scene.sign}</div>
      </AbsoluteFill>
      {/* pelanggan di hadapan bergerak lebih laju: paralaks */}
      <AbsoluteFill style={{transform: `translateX(${-t * 70}px) scale(${1 + t * 0.12})`, transformOrigin: '50% 60%'}}>
        <svg width={1080} height={1920} style={{position: 'absolute', overflow: 'visible'}}>
          {[-20, 230, 720, 990, 1200].map((x, i) => (
            <Person key={x} x={x} y={1170 + (i % 2) * 26} s={2} body={['#0F2A2E', '#122F33'][i % 2]!} head="#0B2023" sway={Math.sin((frame + i * 40) / 30)} />
          ))}
          <rect x={-200} y={1440} width={1600} height={600} fill="#0F2A2E" />
        </svg>
      </AbsoluteFill>
      <Title text={scene.title} color={C.clip} />
      <div style={{position: 'absolute', left: SAFE.left, top: 1262, fontFamily: F.display, fontSize: 27, color: C.clip}}>Ilustrasi</div>
    </Paper>
  );
};

/** Telefon dilindungi perisai, dan langkah keselamatan. */
export const SafetyTips: React.FC<{scene: SceneOf<'safety'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const sh = ramp(frame, 8, 20, settle);
  const k = ramp(frame, 24, 14, smooth);
  return (
    <Paper>
      <Title text={scene.title} />
      {scene.tigaD ? <ShieldPhone /> : <svg width={1080} height={1920} style={{position: 'absolute'}}>
        <g transform={`translate(500,${585 + (1 - ramp(frame, 0, 16)) * 200})`} style={{filter: shadow}}>
          <rect x={-120} y={-205} width={240} height={410} rx={30} fill={C.ink} />
          <rect x={-104} y={-184} width={208} height={368} rx={16} fill={C.paperDeep} />
          <g transform={`scale(${lerp(1.7, 1, sh)})`} opacity={sh}>
            <path d="M0,-150 L128,-104 Q134,70 0,150 Q-134,70 -128,-104 Z" fill={C.marun} stroke={C.clip} strokeWidth={10} />
            <path d="M-56,0 L-12,46 L66,-50" fill="none" stroke={C.clip} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - k} opacity={k > 0 ? 1 : 0} />
          </g>
        </g>
      </svg>}
      {scene.tips.map((tip, i) => {
        const s = say(tip.cue, at(0.18 + (0.6 * i) / scene.tips.length));
        const p = ramp(frame, s, 16, settle);
        const h = 420 / scene.tips.length;
        return (
          <div key={i} style={{position: 'absolute', left: SAFE.left, top: 850 + i * (h + 10), width: CONTENT_WIDTH, height: h - 6, boxSizing: 'border-box', padding: '0 34px', display: 'flex', alignItems: 'center', background: C.clip, borderLeft: `14px solid ${C.marun}`, boxShadow: '0 8px 20px rgba(28,21,18,.18)', fontFamily: F.display, fontWeight: 800, fontSize: 43, lineHeight: 1.12, color: C.ink, opacity: p, transform: `translateX(${(1 - p) * 300}px)`}}>
            <span><Rich text={tip.text} start={s + 10} /></span>
          </div>
        );
      })}
    </Paper>
  );
};
