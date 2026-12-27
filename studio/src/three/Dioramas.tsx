import {useMemo, type ReactNode} from 'react';
import {random, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Paper, SceneTitle, Tag, useScene} from '../components/base';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, lerp, ramp, SAFE, settle, smooth} from '../theme';
import {Box, Matte, projector, Slab, slab, Stage, useCanvasTexture, type Cam, type V3} from './Stage';

const Heading: React.FC<{text: string; size?: number; color?: string; start?: number}> = ({text, size = 66, color, start}) => (
  <SceneTitle text={text} size={size} color={color} start={start} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} />
);
const mesh = {castShadow: true, receiveShadow: true};
/** Pendaratan dengan sedikit lantunan. */
const land = (p: number) => 1 - Math.exp(-5.5 * p) * Math.cos(9 * p) * (1 - p);

const prism = (points: [number, number][], depth: number) => {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: false}).translate(0, 0, -depth / 2);
};

/** Bangunan bank generik: tangga, tiang dan bumbung segi tiga. Tapak di y = 0, lebar 2. */
const ROOF = prism([[-1.08, 0], [1.08, 0], [0, 0.62]], 1.5);
export const Bank: React.FC<{at?: V3; scale?: number; turn?: number; color?: string; trim?: string}> = ({at, scale = 1, turn = 0, color = C.ink, trim = C.paper}) => (
  <group position={at} scale={scale} rotation={[0, turn, 0]}>
    <Box size={[2.3, 0.14, 1.7]} at={[0, 0.07, 0]} color={color} />
    <Box size={[2.1, 0.14, 1.5]} at={[0, 0.21, 0]} color={color} />
    <Box size={[1.7, 1.1, 1]} at={[0, 0.83, -0.12]} color={color} />
    {[-0.84, -0.28, 0.28, 0.84].map((x) => (
      <mesh key={x} {...mesh} position={[x, 0.83, 0.58]}><cylinderGeometry args={[0.1, 0.12, 1.1, 20]} /><Matte color={trim} /></mesh>
    ))}
    <Box size={[2.12, 0.16, 1.5]} at={[0, 1.46, 0]} color={trim} />
    <mesh {...mesh} geometry={ROOF} position={[0, 1.54, 0]}><Matte color={color} /></mesh>
    <mesh position={[0, 1.76, 0.76]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.05, 28]} /><Matte color={trim} /></mesh>
  </group>
);

/** Patung kertas neutral tanpa wajah. */
const Figure: React.FC<{at: V3; body: string; head: string; scarf?: string; scale?: number; sway?: number; children?: ReactNode}> = ({at, body, head, scarf, scale = 1, sway = 0, children}) => (
  <group position={at} scale={scale} rotation={[0, 0, sway]}>
    <mesh {...mesh} position={[0, 0.72, 0]}><cylinderGeometry args={[0.3, 0.5, 1.2, 32]} /><Matte color={body} /></mesh>
    <mesh {...mesh} position={[0, 1.32, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.3, 32, 20]} /><Matte color={body} /></mesh>
    <mesh {...mesh} position={[0, 1.76, scarf ? 0.06 : 0]}><sphereGeometry args={[0.31, 32, 24]} /><Matte color={head} /></mesh>
    {scarf ? (
      <>
        <mesh {...mesh} position={[0, 1.8, -0.1]}><sphereGeometry args={[0.36, 32, 24]} /><Matte color={scarf} /></mesh>
        <mesh {...mesh} position={[0, 1.4, 0]}><coneGeometry args={[0.44, 0.62, 32]} /><Matte color={scarf} /></mesh>
      </>
    ) : null}
    {children}
  </group>
);

const curve = (a: V3, b: V3, lift: number) => new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + lift, (a[2] + b[2]) / 2), new THREE.Vector3(...b));

/** Lengkung yang memanjang dari a ke b mengikut p. */
const Arc: React.FC<{a: V3; b: V3; p: number; lift?: number; r?: number; color: string}> = ({a, b, p, lift = 1.6, r = 0.035, color}) => {
  const key = [...a, ...b, lift, r].join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(() => new THREE.TubeGeometry(curve(a, b, lift), 60, r, 10), [key]);
  if (p <= 0) return null;
  geo.setDrawRange(0, Math.floor(60 * Math.min(1, p)) * 60);
  const tip = curve(a, b, lift).getPoint(Math.min(1, p));
  return (
    <>
      <mesh castShadow geometry={geo}><Matte color={color} /></mesh>
      <mesh position={tip}><sphereGeometry args={[r * 2.6, 16, 12]} /><Matte color={color} /></mesh>
    </>
  );
};

/** Seorang pelaku dilihat dari belakang, dan N bank di hadapannya. */
export const Network3D: React.FC<{scene: SceneOf<'network'>; from: number}> = ({scene, from}) => {
  const {frame, frames, at, say} = useScene();
  const s0 = Math.max(from + 12, say(scene.cue, at(0.3)));
  const each = Math.min(9, (frames - s0 - 30) / scene.count);
  const shown = Math.max(0, Math.min(scene.count, Math.floor((frame - s0) / each) + 1));
  const a = ramp(frame, from + 4, 18, settle);
  const move = ramp(frame, from, frames - from, smooth);
  const cam: Cam = {pos: [lerp(-5, 3.6, move), lerp(14.6, 16, move), 27], look: [0, 0.4, -0.6], shift: 20};
  const spot = (i: number): V3 => [((i % 3) - 1) * 2.75, 0, -5.4 + Math.floor(i / 3) * 2.75];
  const hub: V3 = [0, 1.05, 3.9];
  return (
    <Paper>
      <Stage cam={cam} light={[-6, 11, 5]} area={9}>
        {Array.from({length: scene.count}, (_, i) => {
          const s = s0 + i * each;
          const p = ramp(frame, from + 6 + i * 1.5, 20, (n) => n);
          const hit = ramp(frame, s, 5);
          const [x, , z] = spot(i);
          return (
            <group key={i}>
              {p > 0 ? <group scale={[1, Math.max(0.01, land(p)), 1]} position={[x, 0, z]}><Bank scale={0.92 + 0.1 * Math.sin(hit * Math.PI)} color={hit > 0.5 ? C.marun : C.sea} trim={hit > 0.5 ? C.mark : C.clip} /></group> : null}
              <Arc a={hub} b={[x, 2.05, z]} p={ramp(frame, s - 12, 13, smooth)} lift={2.2} color={C.marun} />
            </group>
          );
        })}
        {/* pelaku dan komputer riba */}
        <group scale={Math.max(0.01, a)} position={[0, 0, 5.1]}>
          <Figure at={[0, 0, 0]} body={C.ink} head={C.ink} scale={1.15} sway={Math.sin(frame / 24) * 0.02} />
          <Box size={[2.4, 0.1, 1]} at={[0, 0.82, -1.15]} color="#7A4B33" />
          {[-1.05, 1.05].map((x) => <Box key={x} size={[0.1, 0.8, 0.9]} at={[x, 0.4, -1.15]} color="#7A4B33" />)}
          <Box size={[0.95, 0.05, 0.6]} at={[0, 0.9, -1.05]} color={C.inkSoft} />
          <Box size={[0.95, 0.62, 0.05]} at={[0, 1.2, -1.42]} rot={[-0.25, 0, 0]} color={C.inkSoft} />
        </group>
      </Stage>
      <Heading text={scene.title} start={from + 4} />
      <div style={{position: 'absolute', left: SAFE.left, top: 335, width: CONTENT_WIDTH, display: 'flex', alignItems: 'center', gap: 22, fontFamily: F.display, color: C.ink}}>
        {shown ? (
          <>
            <span style={{fontWeight: 800, fontSize: 170, lineHeight: 0.9, letterSpacing: '-0.05em', color: C.marun}}>{shown}</span>
            <span style={{fontWeight: 600, fontSize: 40, lineHeight: 1.12, width: 340}}>{scene.countLabel}</span>
          </>
        ) : null}
      </div>
      {a > 0.5 ? <ActorTag cam={cam} text={scene.actor} start={from + 14} /> : null}
    </Paper>
  );
};
const ActorTag: React.FC<{cam: Cam; text: string; start: number}> = ({cam, text, start}) => {
  const [x, y] = projector(cam)([0, 0.95, 5.7]);
  return <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)'}}><Tag dark size={38} start={start}>{text}</Tag></div>;
};

/** Kad kosong 3D, satu bagi setiap unit piktogram. Tiada nama atau nombor. */
export const CardField: React.FC<{count: number; cols: number; start: number; end: number}> = ({count, cols, start, end}) => {
  const {frame, t} = useScene();
  const rows = Math.ceil(count / cols);
  const cam: Cam = {pos: [lerp(-3.4, 2.2, t), 14.6, 14.6], look: [0, 0, 0], shift: -20};
  return (
    <Stage cam={cam} light={[-4, 9, 3]} area={6.5}>
      {Array.from({length: count}, (_, i) => {
        const p = ramp(frame, start - 6 + (i / count) * (end - start), 16, (n) => n);
        if (p <= 0) return null;
        const q = 1 - (1 - p) ** 3;
        const [c, r] = [i % cols, Math.floor(i / cols)];
        const x = (c - (cols - 1) / 2) * 0.6;
        const z = (r - (rows - 1) / 2) * 0.72 + 0.4;
        const top = i % 3 ? C.ink : C.marun;
        return (
          <group key={i} position={[lerp(x * 0.3 + 3, x, q), 0.06 + (1 - q) * 5, lerp(z + 3, z, q)]} rotation={[-Math.PI / 2 + (1 - q) * 5, (1 - q) * 3, (random(`k${i}`) - 0.5) * 0.16]}>
            <mesh {...mesh} geometry={slab(0.54, 0.35, 0.05, 0.05)}><Matte color={top} /></mesh>
            <mesh position={[0, 0.08, 0.027]}><planeGeometry args={[0.54, 0.06]} /><Matte color={C.mute} /></mesh>
            <mesh position={[-0.14, -0.06, 0.03]}><planeGeometry args={[0.12, 0.09]} /><Matte color={C.mark} /></mesh>
          </group>
        );
      })}
    </Stage>
  );
};

/** Mangga konsep; terbuka apabila kelemahan ditemui. */
const SHACKLE = new THREE.TorusGeometry(0.17, 0.05, 12, 24, Math.PI);
const Lock: React.FC<{at: V3; scale: number; open: number; base: string; found: string; rim: string}> = ({at, scale, open, base, found, rim}) => (
  <group position={at} scale={scale}>
    <Slab size={[0.6, 0.5, 0.26]} r={0.08} at={[0, 0.25, 0]} color={open > 0.5 ? found : base} />
    <mesh position={[0, 0.27, 0.135]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.02, 20]} /><Matte color={rim} /></mesh>
    <group position={[-0.17, 0.5 + open * 0.1, 0]} rotation={[0, open * -1.1, 0]}>
      <mesh castShadow geometry={SHACKLE} position={[0.17, 0.1, 0]}><Matte color={rim} /></mesh>
      {[0, 0.34].map((x) => <mesh key={x} castShadow position={[x, 0.03, 0]}><cylinderGeometry args={[0.05, 0.05, 0.16, 12]} /><Matte color={rim} /></mesh>)}
    </group>
  </group>
);

export const Contrast3D: React.FC<{scene: SceneOf<'contrast'>}> = ({scene}) => {
  const {frame, t, at, say} = useScene();
  const cam: Cam = {pos: [lerp(-3.6, 3.6, t), 17.4, 24], look: [0, 0, 0], shift: 120};
  const xy = projector(cam);
  const zs = [-2.75, 2.75];
  const starts = scene.items.map((it, i) => say(it.cue, at(i * 0.45 + 0.04)));
  return (
    <Paper>
      <Stage cam={cam} light={[-5, 10, 5]} area={7.5}>
        {scene.items.map((it, i) => {
          const s = starts[i]!;
          const p = ramp(frame, s, 24, (n) => n);
          if (p <= 0) return null;
          const f = Math.max(0, frame - s - 14);
          const many = it.targets > 4;
          const cols = many ? 9 : it.targets;
          const rows = Math.ceil(it.targets / cols);
          const step = many ? 5 / it.speed : 26 / it.speed;
          // Pengimbas: satu demi satu, atau seluruh lajur serentak.
          const headAt = many ? (f / step) % (cols + 2) : Math.min(cols - 1, f / step);
          const cx = (c: number) => (c - (cols - 1) / 2) * (many ? 0.68 : 1.9);
          return (
            <group key={i} position={[0, lerp(6, 0, land(p)), zs[i]!]}>
              <Slab size={[7, 5, 0.3]} r={0.22} at={[0, 0.15, 0]} rot={[-Math.PI / 2, 0, 0]} color={i ? C.marunDeep : C.clip} />
              {Array.from({length: it.targets}, (_, k) => {
                const [c, r] = many ? [k % cols, Math.floor(k / cols)] : [k, 0];
                const due = many ? (c + random(`o${k}`)) * step : (c + 0.8) * step;
                return <Lock key={k} at={[cx(c), 0.3, many ? (r - (rows - 1) / 2) * 0.72 - 0.45 : -0.2]} scale={many ? 0.86 : 1.9} open={ramp(f, due, 10, settle)} base={i ? '#7C2A42' : C.mute} found={i ? C.mark : C.marun} rim={i ? C.clip : C.ink} />;
              })}
              {many ? (
                <mesh position={[cx(headAt - 0.5), 0.95, -0.45]}><boxGeometry args={[0.07, 1.3, 3.9]} /><meshBasicMaterial color={C.mark} transparent opacity={0.45} /></mesh>
              ) : (
                <group position={[cx(headAt) + 0.25, 1.35 + Math.sin(f / 7) * 0.06, 0.65]} rotation={[-0.35, 0, 0]}>
                  <mesh castShadow><torusGeometry args={[0.42, 0.07, 14, 40]} /><Matte color={C.ink} /></mesh>
                  <mesh><circleGeometry args={[0.4, 40]} /><meshBasicMaterial color="#BFD3CF" transparent opacity={0.4} /></mesh>
                  <mesh castShadow position={[0.5, -0.5, 0]} rotation={[0, 0, Math.PI / 4]}><cylinderGeometry args={[0.07, 0.07, 0.7, 14]} /><Matte color={C.marun} /></mesh>
                </group>
              )}
            </group>
          );
        })}
      </Stage>
      <Heading text={scene.title} />
      {scene.items.map((it, i) => {
        const [x, y] = xy([-3.25, 0.3, zs[i]! + 1.95]);
        return (
          <div key={i} style={{position: 'absolute', left: Math.max(SAFE.left, x), top: y, transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', gap: 14}}>
            <Tag dark={i === 1} size={46} start={starts[i]! + 10}>{it.name}</Tag>
            <Tag size={32} start={starts[i]! + 16}>{it.text}</Tag>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: SAFE.left, top: 262, fontFamily: F.display, fontSize: 28, color: C.inkSoft, opacity: ramp(frame, 14, 10)}}>{scene.footnote}</div>
    </Paper>
  );
};

/** Telefon generik: bukan antara muka mana-mana bank. */
const Phone: React.FC<{at?: V3; rot?: V3; scale?: number; map?: THREE.Texture | null; children?: ReactNode}> = ({at, rot, scale = 1, map, children}) => (
  <group position={at} rotation={rot} scale={scale}>
    <mesh {...mesh} geometry={slab(2, 4, 0.26, 0.28)}><Matte color={C.ink} /></mesh>
    <mesh receiveShadow position={[0, 0, 0.134]}><planeGeometry args={[1.76, 3.7]} />{map ? <Matte key="m" color="#fff" map={map} /> : <Matte key="p" color={C.paper} />}</mesh>
    <mesh position={[0, 1.7, 0.14]} geometry={slab(0.5, 0.1, 0.01, 0.05)}><Matte color={C.ink} /></mesh>
    {children}
  </group>
);

export const SplitObjects: React.FC<{screen: string; left: number; right: number}> = ({screen, left, right}) => {
  const frame = useCurrentFrame();
  const tex = useCanvasTexture(screen, 704, 1480, (c) => {
    c.fillStyle = C.paper;
    c.fillRect(0, 0, 704, 1480);
    c.fillStyle = C.ink;
    c.textAlign = 'center';
    c.font = `600 82px ${F.display}`;
    const lines: string[] = [];
    for (const w of screen.split(' ')) {
      const l = lines[lines.length - 1];
      if (l && c.measureText(`${l} ${w}`).width < 610) lines[lines.length - 1] = `${l} ${w}`;
      else lines.push(w);
    }
    lines.forEach((l, i) => c.fillText(l, 352, 860 + i * 98));
  });
  const cam: Cam = {pos: [0, 2.6, 19], look: [0, 0, 0], shift: 385};
  return (
    <Stage cam={cam} ground={false} area={7}>
      <Phone at={[lerp(-7, -1.28, left), 0, 0]} rot={[0, 0.42 + Math.sin(frame / 34) * 0.16, 0.05]} scale={0.72} map={tex}>
        <mesh castShadow position={[0, 0.65, 0.3]}><torusGeometry args={[0.42, 0.075, 14, 48]} /><Matte color={C.paperDeep} /></mesh>
        <mesh castShadow position={[0, 0.65, 0.31]} rotation={[0, 0, -frame * 0.13]}><torusGeometry args={[0.42, 0.085, 14, 32, 1.7]} /><Matte color={C.marun} /></mesh>
      </Phone>
      <Bank at={[lerp(7, 1.2, right), -0.2, 0]} scale={0.74} turn={-0.45 + Math.sin(frame / 40) * 0.14} color={C.marun} trim={C.clip} />
    </Stage>
  );
};

const SHIELD = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 1.35).lineTo(1.1, 0.98).bezierCurveTo(1.15, -0.4, 0.7, -1, 0, -1.45).bezierCurveTo(-0.7, -1, -1.15, -0.4, -1.1, 0.98).lineTo(0, 1.35);
  return s;
})();
const SHIELD_GEO = new THREE.ExtrudeGeometry(SHIELD, {depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 24});

export const ShieldPhone: React.FC = () => {
  const frame = useCurrentFrame();
  const sh = ramp(frame, 8, 26, settle);
  const k = ramp(frame, 26, 12, settle);
  const rock = Math.sin(frame / 36) * 0.22;
  const cam: Cam = {pos: [0, 2, 21], look: [0, 0, 0], shift: 395};
  return (
    <Stage cam={cam} ground={false} area={5}>
      <Phone rot={[-0.05, 0.5 + rock, 0]} at={[-0.5, (1 - ramp(frame, 0, 18, settle)) * -4, 0]} scale={0.78} />
      {sh > 0 ? (
        <group position={[lerp(6, 0.35, sh), -0.1, 1.2]} rotation={[0, -0.25 + rock + (1 - sh) * 7, 0]} scale={0.8}>
          <mesh {...mesh} geometry={SHIELD_GEO} scale={[1.1, 1.1, 0.7]}><Matte color={C.clip} /></mesh>
          <mesh {...mesh} geometry={SHIELD_GEO} position={[0, 0, 0.12]}><Matte color={C.marun} /></mesh>
          <group position={[-0.05, -0.08, 0.48]} scale={Math.max(0.01, k)}>
            <Box size={[0.24, 0.72, 0.14]} at={[-0.34, -0.08, 0]} rot={[0, 0, Math.PI / 4]} color={C.clip} />
            <Box size={[0.24, 1.35, 0.14]} at={[0.26, 0.12, 0]} rot={[0, 0, -Math.PI / 5]} color={C.clip} />
          </group>
        </group>
      ) : null}
    </Stage>
  );
};

/** Kaunter cawangan sebagai diorama. Ilustrasi, bukan cawangan sebenar. */
export const Counter3D: React.FC<{scene: SceneOf<'people'>}> = ({scene}) => {
  const {frame, t} = useScene();
  const lamp = ramp(frame, 4, 24, smooth);
  const sign = useCanvasTexture(scene.sign, 1600, 220, (c) => {
    c.fillStyle = C.marun;
    c.fillRect(0, 0, 1600, 220);
    c.fillStyle = C.clip;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 128px ${F.display}`;
    c.fillText(scene.sign, 800, 116);
  });
  const cam: Cam = {pos: [lerp(-4.2, 2.6, t), lerp(6.4, 4.8, t), lerp(23.5, 20, t)], look: [0, 1.7, 0], shift: 130};
  const skin = ['#B98463', '#8F5E43', '#CB9A78'];
  return (
    <Paper color={C.sea}>
      <Stage cam={cam} light={[-4, 9, 8]} area={8} ambient={lerp(0.7, 1.7, lamp)}>
        <Box size={[7.6, 0.2, 9]} at={[0, -0.1, 1.2]} color="#C9B48F" />
        <Box size={[7.6, 4.7, 0.2]} at={[0, 2.35, -2.4]} color="#F2C896" />
        <Box size={[0.2, 4.7, 4]} at={[-3.8, 2.35, -0.5]} color="#E3B57F" />
        <mesh castShadow position={[0, 4.1, -2.2]}><boxGeometry args={[5.8, 0.8, 0.16]} /><Matte color={C.marun} /></mesh>
        {sign ? <mesh position={[0, 4.1, -2.11]}><planeGeometry args={[5.8, 0.8]} /><Matte color="#fff" map={sign} /></mesh> : null}
        {[-2.1, 0, 2.1].map((x, i) => (
          <Figure key={x} at={[x, 0.35, -1.1]} body={[C.marunDeep, C.sea, C.marunDeep][i]!} head={skin[i]!} scarf={i === 1 ? C.clip : undefined} scale={1.12} sway={Math.sin((frame + i * 25) / 20) * 0.04} />
        ))}
        <Box size={[7, 1.25, 0.8]} at={[0, 0.62, 0.35]} color="#7A4B33" />
        <Box size={[7.2, 0.12, 1]} at={[0, 1.3, 0.35]} color="#9A6447" />
        {[-1.05, 1.05].map((x) => <Box key={x} size={[0.06, 0.8, 0.7]} at={[x, 1.75, 0.35]} color={C.clip} />)}
        {[-2.1, 0, 2.1].map((x) => <Box key={x} size={[0.55, 0.03, 0.38]} at={[x, 1.38, 0.5]} rot={[0, 0.2, 0]} color={C.clip} />)}
        {[[-2.2, 2.6], [0.1, 2.2], [2.1, 2.8], [-1, 4.1], [1.3, 4.3]].map(([x, z], i) => (
          <Figure key={i} at={[x!, 0, z! + (1 - ramp(frame, i * 4, 30, settle)) * 3]} body={['#24545A', '#5F5247', '#2C5A5F', '#A5502F', '#3B3A4A'][i]!} head={C.ink} scale={0.98} sway={Math.sin((frame + i * 40) / 26) * 0.03} />
        ))}
      </Stage>
      <Heading text={scene.title} color={C.clip} />
      <div style={{position: 'absolute', left: SAFE.left, top: 1300, fontFamily: F.display, fontSize: 27, color: C.clip}}>Ilustrasi</div>
    </Paper>
  );
};

const HILL = prism([[-1.5, -1], [-0.55, 0.25], [0.1, -0.35], [0.7, 0.1], [1.5, -0.7], [1.5, -1]], 0.12);
const HILL2 = prism([[-1.5, -1], [-1.5, -0.6], [-0.7, -0.35], [0.4, -1]], 0.12);
const PLAY = prism([[-0.38, -0.5], [0.5, 0], [-0.38, 0.5]], 0.24);
const CUT3D: Record<'gambar' | 'video' | 'tugasan', (f: number) => ReactNode> = {
  // bingkai gambar berlapis
  gambar: (f) => (
    <>
      <Slab size={[3.5, 2.6, 0.12]} r={0.08} at={[0, 0, -0.2]} color="#BFD3CF" />
      {([[0, 1.2, 3.5, 0.24], [0, -1.2, 3.5, 0.24], [-1.63, 0, 0.24, 2.6], [1.63, 0, 0.24, 2.6]] as const).map(([x, y, w, h], i) => <Box key={i} size={[w, h, 0.5]} at={[x, y, 0]} color={C.clip} />)}
      <mesh castShadow position={[0.75, 0.45 + Math.sin(f / 16) * 0.08, 0]}><sphereGeometry args={[0.28, 32, 24]} /><Matte color={C.mark} /></mesh>
      <mesh {...mesh} geometry={HILL} position={[0, -0.08, 0.02]}><Matte color={C.sea} /></mesh>
      <mesh {...mesh} geometry={HILL2} position={[0, -0.08, 0.17]}><Matte color={C.marun} /></mesh>
    </>
  ),
  // papan klep dengan butang main
  video: (f) => {
    const clap = Math.max(0, Math.sin(Math.min(f, 40) / 6.4)) * 0.5;
    const stripes = Array.from({length: 5}, (_, i) => <Box key={i} size={[0.34, 0.38, 0.37]} at={[-1.3 + i * 0.68, 0, 0]} color={C.clip} />);
    return (
      <>
        <Slab size={[3.5, 2, 0.32]} r={0.08} at={[0, -0.35, 0]} color={C.ink} />
        <group position={[0, 0.88, 0]}><Box size={[3.5, 0.36, 0.34]} color={C.ink} />{stripes}</group>
        <group position={[-1.7, 1.12, 0]} rotation={[0, 0, clap]}><group position={[1.7, 0.18, 0]}><Box size={[3.5, 0.36, 0.34]} color={C.ink} />{stripes}</group></group>
        <mesh {...mesh} geometry={PLAY} position={[0, -0.35, 0.28]} scale={1 + Math.sin(f / 9) * 0.05}><Matte color={C.mark} /></mesh>
      </>
    );
  },
  // buku tugasan; baris ditulis oleh pensel
  tugasan: (f) => {
    const q = (f / 9) % 7;
    const row = Math.min(5, Math.floor(q));
    const done = (i: number) => Math.min(1, Math.max(0, f / 9 - i));
    const y = 0.75 - row * 0.32;
    return (
      <>
        <Slab size={[2.5, 3, 0.34]} r={0.1} at={[0.07, -0.07, -0.2]} color={C.marun} />
        <Slab size={[2.36, 2.86, 0.1]} r={0.06} at={[0, 0, 0.04]} color={C.clip} />
        <Box size={[1.2, 0.18, 0.05]} at={[-0.35, 1.12, 0.12]} color={C.marun} />
        {Array.from({length: 6}, (_, i) => (done(i) > 0 ? <Box key={i} size={[1.9 * done(i), 0.08, 0.04]} at={[-0.95 + 0.95 * done(i), 0.75 - i * 0.32, 0.11]} color={C.mute} /> : null))}
        <group position={[-0.95 + 1.9 * done(row), y, 0.12]} rotation={[0.7, 0, -0.6]}>
          <mesh castShadow position={[0, 0.12, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.24, 16]} /><Matte color={C.ink} /></mesh>
          <mesh castShadow position={[0, 0.84, 0]}><cylinderGeometry args={[0.1, 0.1, 1.2, 16]} /><Matte color={C.mark} /></mesh>
        </group>
      </>
    );
  },
};

export const Cutouts3D: React.FC<{scene: SceneOf<'cutouts'>}> = ({scene}) => {
  const {frame, t, at, say} = useScene();
  const cam: Cam = {pos: [lerp(-1.6, 1.6, t), 1.2, 25], look: [0, 0, 0], shift: 110};
  const xy = projector(cam);
  const spots: V3[] = [[-1.25, 2.05, 0], [1.05, 0.15, 0.5], [-1.2, -1.75, 1]];
  const items = scene.items.map((it, i) => ({it, spot: spots[i]!, s: say(it.cue, at((i * 0.8) / scene.items.length))}));
  return (
    <Paper>
      <Stage cam={cam} ground={false} area={8} light={[-5, 7, 9]}>
        {/* dinding kertas menangkap bayang */}
        <mesh receiveShadow position={[0, 0, -1]}><planeGeometry args={[60, 60]} /><shadowMaterial color={C.ink} opacity={0.24} /></mesh>
        {items.map(({it, spot, s}, i) => {
          const p = ramp(frame, s, 26, (n) => n);
          const q = land(p);
          // Sebelum disebut, objek terapung dan berpusing di tengah; kemudian terbang ke tempatnya.
          const o = frame / 26 + (i * Math.PI * 2) / items.length;
          const intro = land(ramp(frame, i * 4 - 4, 20, (n) => n));
          return (
            <group key={i} position={[lerp(Math.cos(o) * 1.7, spot[0], q), lerp(Math.sin(o) * 1.5 - 0.3, spot[1], q), lerp(3 + Math.sin(o), spot[2], q)]} rotation={[0.12 * Math.sin((frame + i * 20) / 28), (i % 2 ? -0.42 : 0.42) + (1 - q) * Math.sin(frame / 14 + i) * 0.8 + Math.sin((frame + i * 33) / 30) * 0.14, i % 2 ? -0.05 : 0.05]} scale={Math.max(0.01, intro * lerp(0.5, 0.8, q))}>
              {CUT3D[it.icon](Math.max(0, frame - s))}
            </group>
          );
        })}
      </Stage>
      {scene.title ? <Heading text={scene.title} size={104} start={-8} /> : null}
      {items.map(({it, spot, s}, i) => {
        const [x, y] = xy([spot[0] + (i % 2 ? 0.9 : -0.9), spot[1] - 1.02, spot[2] + 0.6]);
        return <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)'}}><Tag dark size={46} start={s + 10}>{it.label}</Tag></div>;
      })}
    </Paper>
  );
};

/** Bank berputar di bawah carta; mengecil hilang sebelum kesimpulan tiba. */
export const ChartBank: React.FC<{leave: number}> = ({leave}) => {
  const frame = useCurrentFrame();
  const p = land(ramp(frame, 8, 26, (n) => n));
  const out = ramp(frame, leave, 12, (n) => n * n);
  const cam: Cam = {pos: [0, 4.5, 15], look: [0, 1, 0], shift: -110};
  return (
    <Stage cam={cam} area={5}>
      <group scale={[1 - out * 0.99, Math.max(0.01, p * (1 - out)), 1 - out * 0.99]} position={[-0.25, 0, 0]}>
        <Bank scale={0.7} turn={-0.6 + frame * 0.006} color={C.sea} trim={C.clip} />
      </group>
    </Stage>
  );
};
