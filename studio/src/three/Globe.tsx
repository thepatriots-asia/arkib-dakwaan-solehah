import {geoEquirectangular, geoGraticule10, geoPath, type GeoPermissibleObjects} from 'd3-geo';
import type {Feature, MultiPolygon, Polygon} from 'geojson';
import {useEffect, useMemo, useState} from 'react';
import {cancelRender, continueRender, delayRender} from 'remotion';
import * as THREE from 'three';
import {Paper, SceneTitle, Tag, useScene} from '../components/base';
import {cameraAt, loadGeo} from '../components/WorldMap';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, lerp, ramp, SAFE, settle, smooth} from '../theme';
import {Matte, projector, Stage, type Cam, type V3} from './Stage';

type LonLat = [number, number];
const R = 10;
const RAD = Math.PI / 180;
const FOV = 30;
const HALF = Math.tan((FOV / 2) * RAD) * (1080 / 1920); // separuh lebar pandangan pada jarak 1

/** Lon/lat → titik pada sfera, sepadan dengan UV SphereGeometry. */
const on = ([lon, lat]: LonLat, r = R): THREE.Vector3 => {
  const phi = (lon + 180) * RAD;
  const th = (90 - lat) * RAD;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)).multiplyScalar(r);
};
const arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/** Laut, grid dan daratan pada tingkap lon/lat [barat, utara, lebar, tinggi]. */
const paint = (world: Feature[], [west, north, w, h]: [number, number, number, number], px: number) => {
  const el = document.createElement('canvas');
  el.width = Math.round(w * px);
  el.height = Math.round(h * px);
  const c = el.getContext('2d')!;
  const projection = geoEquirectangular().scale(px / RAD).translate([-west * px, north * px]).precision(0.05);
  const path = geoPath(projection, c);
  c.fillStyle = C.sea;
  c.fillRect(0, 0, el.width, el.height);
  c.beginPath();
  path(geoGraticule10());
  c.strokeStyle = C.seaLine;
  c.lineWidth = px * 0.16;
  c.stroke();
  const land = {type: 'FeatureCollection', features: world} as GeoPermissibleObjects;
  c.beginPath();
  path(land);
  c.shadowColor = 'rgba(0,0,0,.5)';
  c.shadowBlur = px * 0.7;
  c.shadowOffsetY = px * 0.25;
  c.fillStyle = C.land;
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = '#B9A888';
  c.lineWidth = Math.max(1, px * 0.05);
  c.stroke();
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Negara timbul: permukaan atas dan dinding tepi. Ketinggian 1 unit; diskalakan melalui `lift`. */
const relief = (f: Feature, h: number) => {
  const g = f.geometry as Polygon | MultiPolygon;
  const pos: number[] = [];
  const tri = (...v: THREE.Vector3[]) => v.forEach((p) => pos.push(p.x, p.y, p.z));
  for (const [outer] of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const ring = outer!.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y));
    if (ring.length < 3) continue;
    if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
    const at = (i: number, r: number) => on([ring[i]!.x, ring[i]!.y], r);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, []) as [number, number, number][]) tri(at(a, R + h), at(b, R + h), at(c, R + h));
    ring.forEach((_, i) => {
      const j = (i + 1) % ring.length;
      tri(at(i, R), at(j, R), at(j, R + h), at(i, R), at(j, R + h), at(i, R + h));
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
};

/** Kamera di atas `center`; semakin dekat semakin condong supaya bentuk 3D kelihatan. */
const globeCam = (center: LonLat, span: number): Cam & {tilt: number} => {
  const near = 1 - ramp(span, 14, 70, smooth);
  const dist = (R * span * RAD) / 2 / HALF;
  const n = on(center, 1);
  const north = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
  const tilt = near * 38 * RAD;
  const look = n.clone().multiplyScalar(R * near);
  const pos = n.clone().multiplyScalar(R).addScaledVector(n, dist * Math.cos(tilt)).addScaledVector(north, -dist * Math.sin(tilt));
  return {pos: arr(pos), look: arr(look), up: arr(north), fov: FOV, tilt};
};

export const Globe: React.FC<{scene: SceneOf<'map'>}> = ({scene}) => {
  const {frame, t, at, say} = useScene();
  const [geo, setGeo] = useState<Awaited<ReturnType<typeof loadGeo>> | null>(null);
  const [handle] = useState(() => delayRender('Memuatkan glob'));
  useEffect(() => {
    loadGeo().then(setGeo).catch(cancelRender);
    return () => continueRender(handle);
  }, [handle]);

  // Lukisan halus hanya di kawasan yang didekati kamera.
  const close = JSON.stringify(scene.camera.filter((k) => k.span < 45).map((k) => k.center));
  const near = Math.min(...scene.camera.map((k) => k.span));
  const made = useMemo(() => {
    if (!geo) return null;
    const patches = (JSON.parse(close) as LonLat[]).map(([lon, lat]) => {
      const size = 56;
      const win: [number, number, number, number] = [lon - size / 2, Math.min(85, lat + size / 2 + 6), size, size];
      return {win, tex: paint(geo.world, win, 4096 / size)};
    });
    const id = (f: Feature) => String(f.id).padStart(3, '0');
    const lifted = scene.highlight.flatMap((h) => {
      const f = geo.detail.find((x) => id(x) === h) ?? geo.world.find((x) => id(x) === h);
      return f ? [relief(f, R * near * RAD * 0.05)] : [];
    });
    return {base: paint(geo.world, [-180, 90, 360, 180], 4096 / 360), patches, lifted};
  }, [geo, close, near, scene.highlight]);
  useEffect(() => {
    if (!made) return;
    requestAnimationFrame(() => continueRender(handle));
    return () => {
      made.base.dispose();
      made.patches.forEach((p) => p.tex.dispose());
      made.lifted.forEach((g) => g.dispose());
    };
  }, [made, handle]);

  const {center, span} = cameraAt(scene.camera, t);
  const cam = globeCam(center, span);
  const xy = projector(cam);
  const eye = new THREE.Vector3(...cam.pos);
  // Cahaya mengikut kamera dari kiri atas supaya sasaran sentiasa terang.
  const n = on(center, 1);
  const north = new THREE.Vector3(...cam.up!);
  const east = new THREE.Vector3().crossVectors(north, n);
  const light = n.clone().multiplyScalar(1).addScaledVector(north, 0.55).addScaledVector(east, -0.75).multiplyScalar(14);
  // Negara timbul bersama penanda utamanya.
  const star = scene.markers.find((m) => m.strong);
  const grow = ramp(frame, star ? say(star.cue, at(star.start)) : at(0.2), 26, settle);
  const px = (R * span * RAD) / 1080; // unit dunia bagi satu piksel
  const pins = scene.markers.map((m) => {
    const s = say(m.cue, at(m.start));
    const p = on(m.at as LonLat);
    const facing = p.clone().normalize().dot(eye.clone().sub(p).normalize());
    return {m, s, p, live: frame >= s && frame <= at(m.end), see: Math.max(0, Math.min(1, (facing - 0.08) / 0.15)), drop: ramp(frame, s, 14, settle)};
  });
  const tall = (strong: boolean) => px * (strong ? 120 : 84);
  return (
    <Paper>
      {made ? (
        <Stage cam={cam} light={arr(light)} area={Math.min(11, R * span * RAD)} ambient={2.1} ground={false} style={{filter: span > 60 ? 'drop-shadow(0 34px 30px rgba(28,21,18,.35))' : undefined}}>
          <mesh>
            <sphereGeometry args={[R, 128, 96]} />
            <Matte color="#fff" map={made.base} />
          </mesh>
          {made.patches.map(({win: [w, nth, sx, sy], tex}, i) => (
            <mesh key={i} receiveShadow scale={1.0006}>
              <sphereGeometry args={[R, 96, 96, (w + 180) * RAD, sx * RAD, (90 - nth) * RAD, sy * RAD]} />
              <Matte color="#fff" map={tex} />
            </mesh>
          ))}
          {grow > 0 ? made.lifted.map((g, i) => (
            <mesh key={i} geometry={g} castShadow receiveShadow scale={lerp(0.996, 1.0008, grow)}>
              <meshLambertMaterial color={C.marun} side={THREE.DoubleSide} />
            </mesh>
          )) : null}
          {pins.map(({m, p, live, see, drop}, i) => {
            if (!live || see <= 0) return null;
            const h = tall(m.strong);
            const up = p.clone().normalize();
            const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
            return (
              <group key={i} position={p.clone().addScaledVector(up, (1 - drop) * h * 2)} quaternion={q} scale={h}>
                <mesh castShadow position={[0, 0.42, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.13, 0.84, 24]} /><Matte color={C.ink} /></mesh>
                <mesh castShadow position={[0, 0.92, 0]}><sphereGeometry args={[0.25, 32, 24]} /><Matte color={m.strong ? C.mark : C.marun} /></mesh>
              </group>
            );
          })}
        </Stage>
      ) : null}
      {pins.map(({m, s, p, live, see}, i) => {
        if (!live || see <= 0) return null;
        const [x, y] = xy(arr(p.clone().addScaledVector(p.clone().normalize(), tall(m.strong) * 0.92)));
        const tf = {kanan: 'translate(38px,-50%)', kiri: 'translate(calc(-100% - 38px),-50%)', atas: 'translate(-50%,calc(-100% - 40px))', bawah: 'translate(-50%,40px)'}[m.side];
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: tf, opacity: see}}>
            <Tag start={s + 5} dark={m.strong} size={m.strong ? 50 : 36}>{m.label}</Tag>
          </div>
        );
      })}
      {scene.title ? <SceneTitle text={scene.title} size={66} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} /> : null}
    </Paper>
  );
};
