import {AbsoluteFill, Img} from 'remotion';
import type {ReactNode} from 'react';
import type {SceneOf} from '../schema';
import {C, F, lerp, ramp, SAFE, settle, smooth} from '../theme';
import {HandArrow, HandCircle, Paper, useScene} from './base';

type Key = {at: number; x: number; y: number; zoom: number};
const camAt = (keys: Key[], t: number) => {
  const i = keys.findIndex((k) => k.at > t);
  const last = keys[keys.length - 1]!;
  if (i === -1) return {...last, zoom: last.zoom * (1 + 0.06 * (t - last.at))};
  if (i === 0) return keys[0]!;
  const [a, b] = [keys[i - 1]!, keys[i]!];
  const e = smooth((t - a.at) / (b.at - a.at));
  const zoom = Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), e));
  const u = Math.abs(a.zoom - b.zoom) < 0.01 ? e : (1 / zoom - 1 / a.zoom) / (1 / b.zoom - 1 / a.zoom);
  return {x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), zoom, at: t};
};

/**
 * Gambar sebagai cetakan di atas meja: masuk senget, kemudian kamera menghampiri.
 * Imej diletak pada nisbah 3:4 dan dipangkas (object-fit) jika berbeza.
 */
export const usePhotoCamera = (keys: Key[], intro = true) => {
  const {frame, t} = useScene();
  const cam = camAt(keys, t);
  const W = 1440;
  const H = 1920;
  const enter = intro ? ramp(frame, 0, 34, smooth) : 1;
  const print = lerp(0.64, 1, enter);
  const rot = lerp(-4, 0, enter);
  // Kekalkan imej memenuhi skrin.
  const hx = 540 / (W * cam.zoom);
  const hy = 960 / (H * cam.zoom);
  const px = Math.max(hx, Math.min(1 - hx, cam.x));
  const py = Math.max(hy, Math.min(1 - hy, cam.y));
  const zoom = cam.zoom;
  const toScreen = (x: number, y: number): [number, number] => [540 + (x - px) * W * zoom * print, 960 + (y - py) * H * zoom * print];
  return {W, H, px, py, zoom, print, rot, enter, toScreen};
};

export const PhotoStage: React.FC<{src: string; foreground?: string; cam: ReturnType<typeof usePhotoCamera>; shade?: number; children?: ReactNode}> = ({src, foreground, cam, shade = 0, children}) => {
  const {W, H, px, py, zoom, print, rot, enter} = cam;
  const layer = (depth: number) => {
    const z = 1 + (zoom - 1) * depth;
    return `translate(${540 - px * W * z + (1 - depth) * (px - 0.5) * W},${960 - py * H * z}px)`.replace(/,(-?[\d.]+)px/, 'px,$1px') + ` scale(${z})`;
  };
  const border = 34 * (1 - enter);
  return (
    <Paper color={C.paperDeep}>
      <AbsoluteFill style={{transform: `scale(${print}) rotate(${rot}deg)`}}>
        <div style={{position: 'absolute', inset: -border, background: C.clip, boxShadow: '0 30px 70px rgba(28,21,18,.45)'}} />
        <AbsoluteFill style={{overflow: 'hidden'}}>
          <Img src={src} style={{position: 'absolute', width: W, height: H, objectFit: 'cover', transformOrigin: '0 0', transform: layer(1)}} />
          {foreground ? <Img src={foreground} style={{position: 'absolute', width: W, height: H, objectFit: 'cover', transformOrigin: '0 0', transform: layer(1.18)}} /> : null}
          {shade ? <AbsoluteFill style={{background: `linear-gradient(rgba(20,12,12,${shade}) 35%, rgba(20,12,12,${shade * 0.25}) 75%)`}} /> : null}
        </AbsoluteFill>
      </AbsoluteFill>
      {children}
    </Paper>
  );
};

export const PhotoStory: React.FC<{scene: SceneOf<'photo'>}> = ({scene}) => {
  const {frame, at, image} = useScene();
  const cam = usePhotoCamera(scene.camera);
  return (
    <PhotoStage src={image(scene.image)} foreground={scene.foreground ? image(scene.foreground) : undefined} cam={cam}>
      {scene.annotations.map((a, i) => {
        const s = at(a.start);
        const e = at(a.end);
        if (frame < s || frame > e + 8) return null;
        const [x, y] = cam.toScreen(a.x, a.y);
        const o = a.end < 1 ? 1 - ramp(frame, e, 8) : 1;
        const lx = Math.max(SAFE.left + 150, Math.min(1080 - SAFE.right - 150, x + a.labelDx));
        const ly = Math.max(SAFE.top + 60, Math.min(SAFE.contentBottom - 60, y + a.labelDy));
        const ang = Math.atan2(y - ly, x - lx);
        const p = ramp(frame, s + 4, 14, settle);
        return (
          <AbsoluteFill key={i} style={{opacity: o}}>
            <svg width={1080} height={1920} style={{position: 'absolute'}}>
              {a.radius ? <HandCircle cx={x} cy={y} r={a.radius} start={s} color={C.mark} width={8} /> : null}
              <HandArrow x1={lx + Math.cos(ang) * 70} y1={ly + Math.sin(ang) * 64} x2={x - Math.cos(ang) * (a.radius + 22)} y2={y - Math.sin(ang) * (a.radius + 22)} start={s + 10} color={C.mark} width={8} />
            </svg>
            <div style={{position: 'absolute', left: lx, top: ly, transform: `translate(-50%,-50%) scale(${lerp(0.9, 1, p)})`, opacity: p, textAlign: 'center', fontFamily: F.hand, fontWeight: 700, fontSize: 52, lineHeight: 1.1, color: C.ink, background: C.clip, padding: '16px 24px 8px', width: 'max-content', maxWidth: 420, boxShadow: '0 8px 20px rgba(0,0,0,.35)'}}>
              {a.text}
            </div>
          </AbsoluteFill>
        );
      })}
    </PhotoStage>
  );
};
