import {geoGraticule10, geoMercator, geoPath, type GeoPermissibleObjects} from 'd3-geo';
import {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, interpolate} from 'remotion';
import {feature} from 'topojson-client';
import type {Topology, GeometryCollection} from 'topojson-specification';
import type {Feature, FeatureCollection} from 'geojson';
import type {SceneOf} from '../schema';
import {C, F, lerp, ramp, SAFE, smooth, CONTENT_WIDTH} from '../theme';
import {asset, Paper, SceneTitle, SHIP_PATH, Tag, useScene} from './base';

type LonLat = [number, number];
let cache: Promise<{world: Feature[]; detail: Feature[]}> | null = null;
export const loadGeo = () =>
  (cache ??= Promise.all([fetch(asset('geo/dunia-50m.json')).then((r) => r.json()), fetch(asset('geo/asia-tenggara-10m.json')).then((r) => r.json())]).then(([topo, detail]) => ({
    world: (feature(topo as Topology, (topo as Topology).objects.countries as GeometryCollection) as FeatureCollection).features,
    detail: (detail as FeatureCollection).features,
  })));

/** Laluan licin (Catmull-Rom) yang melalui setiap titik, dengan jarak terkumpul. */
const densify = (pts: LonLat[]) => {
  const out: LonLat[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i]!, pts[i]!, pts[i + 1]!, pts[i + 2] ?? pts[i + 1]!];
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      const f = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]!);
  const dist = [0];
  for (let i = 1; i < out.length; i++) dist.push(dist[i - 1]! + Math.hypot(out[i]![0] - out[i - 1]![0], out[i]![1] - out[i - 1]![1]));
  return {pts: out, dist, total: dist[dist.length - 1]!};
};
const pointAt = (r: ReturnType<typeof densify>, p: number): {pos: LonLat; index: number} => {
  const d = Math.max(0, Math.min(1, p)) * r.total;
  let i = r.dist.findIndex((x) => x >= d);
  if (i < 1) i = 1;
  const t = (d - r.dist[i - 1]!) / Math.max(1e-9, r.dist[i]! - r.dist[i - 1]!);
  const [a, b] = [r.pts[i - 1]!, r.pts[i]!];
  return {pos: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], index: i};
};

export const cameraAt = (keys: SceneOf<'map'>['camera'], t: number) => {
  const last = keys[keys.length - 1]!;
  let i = keys.findIndex((k) => k.at > t);
  if (i === -1) return {center: last.center as LonLat, span: last.span * (1 - 0.05 * (t - last.at))};
  if (i === 0) return {center: keys[0]!.center as LonLat, span: keys[0]!.span};
  const [a, b] = [keys[i - 1]!, keys[i]!];
  const e = smooth((t - a.at) / (b.at - a.at));
  const span = Math.exp(lerp(Math.log(a.span), Math.log(b.span), e));
  // Semasa zum, gerakkan pusat selari dengan rentang supaya sasaran tidak terkeluar.
  const u = Math.abs(a.span - b.span) < 0.01 * a.span ? e : (span - a.span) / (b.span - a.span);
  return {center: [lerp(a.center[0], b.center[0], u), lerp(a.center[1], b.center[1], u)] as LonLat, span};
};

export const WorldMap: React.FC<{scene: SceneOf<'map'>}> = ({scene}) => {
  const {frame, t, at, say} = useScene();
  const [geo, setGeo] = useState<Awaited<ReturnType<typeof loadGeo>> | null>(null);
  const [handle] = useState(() => delayRender('Memuatkan data peta'));
  useEffect(() => {
    loadGeo()
      .then((g) => {
        setGeo(g);
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [handle]);
  const routes = useMemo(() => scene.routes.map((r) => densify(r.points as LonLat[])), [scene.routes]);

  const cam = cameraAt(scene.camera, t);
  const projection = geoMercator()
    .scale(1080 / ((cam.span * Math.PI) / 180))
    .translate([540, 800])
    .center(cam.center)
    .clipExtent([[-60, -60], [1140, 1980]]);
  const path = geoPath(projection);
  const xy = (p: LonLat) => projection(p) ?? [-999, -999];
  // butiran 10m masuk apabila zum dekat
  // Data 10m hanya meliputi Asia Tenggara; di tempat lain kekalkan peta dunia.
  const inDetail = cam.center[0] > 97 && cam.center[0] < 116 && cam.center[1] > -5 && cam.center[1] < 11;
  const detail = !inDetail ? 0 : cam.span <= 38 ? 1 : cam.span >= 60 ? 0 : (60 - cam.span) / 22;
  const hi = new Set(scene.highlight);
  const land = (fs: Feature[]) => {
    const rest: Feature[] = [];
    const sel: Feature[] = [];
    fs.forEach((f) => (hi.has(String(f.id).padStart(3, '0')) || hi.has(String(f.id)) ? sel : rest).push(f));
    const d = (list: Feature[]) => path({type: 'FeatureCollection', features: list} as GeoPermissibleObjects) ?? '';
    const glow = ramp(frame, at(0.12), 18, smooth);
    return (
      <>
        <path d={d(rest)} fill={C.land} stroke="#B9A888" strokeWidth={1.4} />
        <path d={d(sel)} fill={C.land} />
        <path d={d(sel)} fill={C.marun} fillOpacity={glow} stroke={C.land} strokeWidth={1.4} />
      </>
    );
  };

  return (
    <Paper color={C.sea}>
      {geo ? (
        <AbsoluteFill>
          <svg width={1080} height={1920} style={{position: 'absolute'}}>
            <path d={path(geoGraticule10()) ?? ''} fill="none" stroke={C.seaLine} strokeWidth={1.5} />
            {detail < 1 ? <g>{land(geo.world)}</g> : null}
            {detail > 0 ? <g opacity={detail}>{land(geo.detail)}</g> : null}
            {scene.routes.map((r, i) => {
              const dense = routes[i]!;
              const p = ramp(frame, at(r.start), at(r.end) - at(r.start), smooth);
              if (p <= 0) return null;
              const head = pointAt(dense, p);
              const pts = [...dense.pts.slice(0, head.index), head.pos].map((q) => xy(q as LonLat));
              const d = 'M' + pts.map((q) => q.map((n) => n.toFixed(1)).join(',')).join('L');
              const ship = (q: number, key: string, scale: number, side: number) => {
                const a = pointAt(dense, q);
                const [x, y] = xy(a.pos);
                const [x2, y2] = xy(pointAt(dense, Math.min(1, q + 0.004)).pos);
                const [x0, y0] = xy(pointAt(dense, Math.max(0, q - 0.004)).pos);
                const ang = Math.atan2(y2 - y0, x2 - x0);
                const off = side * 13;
                return (
                  <g key={key} transform={`translate(${x - Math.sin(ang) * off},${y + Math.cos(ang) * off}) rotate(${((side < 0 ? ang + Math.PI : ang) * 180) / Math.PI}) scale(${scale})`}>
                    <path d={SHIP_PATH} fill={C.clip} stroke={C.ink} strokeWidth={1.6} />
                  </g>
                );
              };
              const flow = ramp(frame, at(r.end) - 6, 14);
              return (
                <g key={i}>
                  <path d={d} fill="none" stroke={C.ink} strokeOpacity={0.35} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
                  <path d={d} fill="none" stroke={C.mark} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                  {Array.from({length: r.ships}, (_, s) => {
                    const dir = s % 2 ? -1 : 1;
                    const q = (((s / r.ships + dir * (frame / 30) * 0.02) % 1) + 1) % 1;
                    return flow > 0 && q > 0.01 && q < 0.99 ? ship(q, `s${s}`, 1.05 * flow, dir) : null;
                  })}
                  {flow < 1 || !r.ships ? <g opacity={r.ships ? 1 - flow : 1}>{ship(p, 'lead', 2, 0)}</g> : null}
                </g>
              );
            })}
            {scene.markers.map((m, i) => {
              const s = say(m.cue, at(m.start));
              if (frame < s || frame > at(m.end)) return null;
              const [x, y] = xy(m.at as LonLat);
              const drop = ramp(frame, s, 12);
              const ring = ramp(frame, s + 6, 26);
              const r = m.strong ? 17 : 12;
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r={r + ring * 60} fill="none" stroke={C.clip} strokeWidth={5 * (1 - ring)} />
                  <circle cx={x} cy={y - (1 - drop) * 70} r={r * drop} fill={m.strong ? C.marun : C.ink} stroke={C.clip} strokeWidth={5} />
                </g>
              );
            })}
          </svg>
          {scene.seaLabels.map((l, i) => {
            const [x, y] = xy(l.at as LonLat);
            const o = Math.min(ramp(frame, at(l.start), 14), 1 - ramp(frame, at(l.end) - 10, 10));
            return (
              <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', opacity: o * 0.9, fontFamily: F.news, fontStyle: 'italic', fontWeight: 500, fontSize: 38, color: '#BFD3CF', whiteSpace: 'nowrap'}}>
                {l.label}
              </div>
            );
          })}
          {scene.routes.map((r, i) => {
            const p = ramp(frame, at(r.start), at(r.end) - at(r.start), smooth);
            if (!r.label || p <= 0) return null;
            const [x, y] = xy(pointAt(routes[i]!, p).pos);
            const out = ramp(frame, at(r.end) + 8, 10);
            return (
              <div key={i} style={{position: 'absolute', left: x, top: y - 96, transform: `translateX(${-interpolate(x, [SAFE.left, 1080 - SAFE.right], [0, 100], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}%)`, opacity: 1 - out}}>
                <Tag dark start={at(r.start) + 4}>{r.label}</Tag>
              </div>
            );
          })}
          {scene.markers.map((m, i) => {
            const s = say(m.cue, at(m.start));
            if (frame < s || frame > at(m.end)) return null;
            const [x, y] = xy(m.at as LonLat);
            const tf = {kanan: 'translate(30px,-50%)', kiri: 'translate(calc(-100% - 30px),-50%)', atas: 'translate(-50%,calc(-100% - 28px))', bawah: 'translate(-50%,28px)'}[m.side];
            return (
              <div key={i} style={{position: 'absolute', left: x, top: y, transform: tf}}>
                <Tag start={s + 5} dark={m.strong} size={m.strong ? 42 : 34}>{m.label}</Tag>
              </div>
            );
          })}
        </AbsoluteFill>
      ) : null}
      {scene.title ? (
        <div style={{position: 'absolute', left: SAFE.left - 24, top: SAFE.top - 10, maxWidth: CONTENT_WIDTH + 24, background: C.clip, padding: '20px 30px 26px 24px', boxShadow: '0 10px 28px rgba(0,0,0,.3)', clipPath: `inset(-40px ${(1 - ramp(frame, 2, 16, smooth)) * 100}% -40px -40px)`}}>
          <SceneTitle text={scene.title} size={62} />
        </div>
      ) : null}
    </Paper>
  );
};
