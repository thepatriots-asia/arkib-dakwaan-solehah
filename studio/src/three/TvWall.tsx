import {useOffthreadVideoTexture} from '@remotion/three';
import {useMemo} from 'react';
import {Audio, Sequence} from 'remotion';
import '@fontsource/noto-sans-kr/800.css';
import {asset, Paper, SceneTitle, Tag, useScene} from '../components/base';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, formatDate, lerp, ramp, SAFE, smooth} from '../theme';
import {Box, projector, Slab, Stage, useCanvasTexture, type Cam, type V3} from './Stage';

type Item = SceneOf<'tv'>['items'][number];
const KR = 'Noto Sans KR';
const LOOK = [{bg: C.marun, ink: C.clip}, {bg: C.sea, ink: C.clip}, {bg: C.clip, ink: C.ink}];
const SPOTS: V3[] = [[-0.72, 2.12, 0], [0.72, 0, 0.3], [-0.72, -2.12, 0.6]];

/** Kad teks tajuk sebenar. Sengaja bukan tiruan grafik siaran stesen. */
const TextScreen: React.FC<{item: Item; look: {bg: string; ink: string}}> = ({item, look}) => {
  const [W, H] = [1600, 900];
  const tex = useCanvasTexture(
    item.url,
    W,
    H,
    (c) => {
      c.fillStyle = look.bg;
      c.fillRect(0, 0, W, H);
      c.textBaseline = 'alphabetic';
      c.fillStyle = look.ink;
      c.font = `800 62px ${F.display}`;
      c.fillText(item.publication, 80, 122);
      c.textAlign = 'right';
      c.font = `600 48px ${F.display}`;
      c.fillText(formatDate(item.date ?? ''), W - 80, 120);
      c.textAlign = 'left';
      c.fillRect(80, 156, W - 160, 5);
      // Saiz terbesar yang muat.
      const words = (item.headline ?? '').split(' ');
      const k = item.highlight ? (item.headline ?? '').indexOf(item.highlight) : -1;
      let size = 190;
      let lines: string[][] = [];
      for (; size > 60; size -= 6) {
        c.font = `800 ${size}px ${F.display}, "${KR}"`;
        lines = [];
        for (const w of words) {
          const l = lines[lines.length - 1];
          if (l && c.measureText([...l, w].join(' ')).width <= W - 160) l.push(w);
          else lines.push([w]);
        }
        if (lines.length * size * 1.14 < 620 && words.every((w) => c.measureText(w).width <= W - 160)) break;
      }
      let at = 0;
      const y0 = 200 + (660 - lines.length * size * 1.14) / 2;
      lines.forEach((l, i) => {
        let x = 80;
        const y = y0 + (i + 0.86) * size * 1.14;
        l.forEach((w, j) => {
          const inside = (i: number) => k >= 0 && i >= k && i < k + item.highlight!.length;
          const strong = inside(at);
          const joined = strong && j < l.length - 1 && inside(at + w.length + 1);
          const width = c.measureText(`${w} `).width;
          if (strong) {
            c.fillStyle = C.mark;
            c.fillRect(x - size * 0.06, y - size * 0.84, (joined ? width : c.measureText(w).width) + size * 0.12, size * 1.08);
          }
          c.fillStyle = strong ? C.ink : look.ink;
          c.fillText(w, x, y);
          x += width;
          at += w.length + 1;
        });
      });
    },
    () => document.fonts.load(`800 40px "${KR}"`, item.headline ?? ''),
  );
  return tex ? <meshBasicMaterial map={tex} toneMapped={false} /> : null;
};

const SCREEN = 3.04 / 1.71;
/** Klip memenuhi skrin TV; klip menegak dipotong pada ketinggian `focus`. */
const ClipScreen: React.FC<{src: string; focus: number}> = ({src, focus}) => {
  const tex = useOffthreadVideoTexture({src});
  const img = tex?.image as {width: number; height: number} | undefined;
  if (tex && img) {
    const r = img.width / img.height / SCREEN;
    tex.repeat.set(Math.min(1, 1 / r), Math.min(1, r));
    tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) * (1 - focus));
  }
  return tex ? <meshBasicMaterial map={tex} toneMapped={false} /> : null;
};

const Tv: React.FC<{item: Item; at: V3; turn: number; look: {bg: string; ink: string}; on: number; src?: string}> = ({item, at, turn, look, on, src}) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Slab size={[3.44, 2, 0.9]} r={0.14} at={[0, 0, -0.5]} color="#8A5638" />
    <Slab size={[3.28, 1.86, 0.08]} r={0.1} at={[0, 0, 0]} color={C.ink} />
    {[-1.2, 1.2].map((x) => <Box key={x} size={[0.3, 0.1, 0.5]} at={[x, -1.03, -0.4]} color={C.inkSoft} />)}
    <mesh position={[0, 0, 0.06]} scale={[1, Math.max(0.01, on), 1]}>
      <planeGeometry args={[3.04, 1.71]} />
      {src ? <Sequence layout="none" from={-Math.round(item.clipFrom * 30)}><ClipScreen src={src} focus={item.clipY} /></Sequence> : <TextScreen item={item} look={look} />}
    </mesh>
  </group>
);

/** Pembuka: kamera menyambar dari TV ke TV, kemudian undur dan menunjukkan semuanya. */
export const TvWall: React.FC<{scene: SceneOf<'tv'>}> = ({scene}) => {
  const {frame, frames, image} = useScene();
  const n = scene.items.length;
  const pull = Math.round(frames * 0.62);
  const each = pull / n;
  const whip = Math.min(9, each * 0.35);
  const starts = useMemo(() => scene.items.map((_, i) => Math.round(i * each)), [scene.items, each]);
  const back = ramp(frame, pull - 4, 15, smooth);
  let look: V3 = [...SPOTS[0]!];
  starts.forEach((s, i) => {
    if (!i) return;
    const q = ramp(frame, s - whip / 2, whip, smooth);
    look = look.map((v, k) => lerp(v, SPOTS[i]![k]!, q)) as V3;
  });
  const now = Math.min(n - 1, Math.max(0, starts.filter((s) => frame >= s).length - 1));
  // Tolakan perlahan ke arah skrin supaya tiada bingkai yang beku.
  const push = ramp(frame, starts[now]!, each, (x) => x);
  look = look.map((v, k) => lerp(v, [0, 0, 0][k]!, back)) as V3;
  const dist = lerp(12.6 - push, 21.8 - ramp(frame, pull, frames - pull, (x) => x) * 0.8, back);
  const side = lerp((now % 2 ? -1 : 1) * lerp(2.2, 0.8, push), 0.4, back);
  const cam: Cam = {pos: [look[0] + side, look[1] + 0.5, look[2] + dist], look, shift: lerp(180, 25, back)};
  const item = scene.items[now]!;
  const xy = projector(cam);
  return (
    <Paper color={C.ink}>
      <Stage cam={cam} ground={false} area={7} light={[-4, 6, 10]}>
        {scene.items.map((it, i) => (
          <Tv key={i} item={it} at={SPOTS[i]!} turn={i % 2 ? -0.1 : 0.1} look={LOOK[i % 3]!} on={i ? ramp(frame, starts[i]! - 3, 5) : 1} src={it.clip ? image(it.clip) : undefined} />
        ))}
      </Stage>
      {back < 0.05 ? (
        <>
          <div key={now} style={{position: 'absolute', left: SAFE.left, top: 215, fontFamily: F.display, fontWeight: 800, fontSize: 112, lineHeight: 1, letterSpacing: '-0.04em', color: C.ink, background: C.mark, padding: '6px 28px 20px', transform: `scale(${lerp(1.25, 1, now ? ramp(frame, starts[now]!, 7) : 1)})`, transformOrigin: '0 50%'}}>{item.place}</div>
          {item.translation ? (
            <div style={{position: 'absolute', left: SAFE.left, top: 1130, width: CONTENT_WIDTH}}>
              <Tag start={now ? starts[now]! + 3 : -20} size={40} style={{whiteSpace: 'normal'}}>{item.translation}</Tag>
            </div>
          ) : null}
        </>
      ) : null}
      {scene.items.map((it, i) => {
        // Kredit melekat di bawah setiap TV yang memainkan klip.
        if (!it.clip || (back < 0.4 && i !== now)) return null;
        const [x, y] = xy([SPOTS[i]![0] - 1.6, SPOTS[i]![1] - 0.98, SPOTS[i]![2] + 0.1]);
        return <div key={i} style={{position: 'absolute', left: x, top: y, transform: 'translateY(-50%)'}}><Tag size={lerp(44, 30, back)} start={i ? starts[i]! : -20}>Ihsan {it.publication}</Tag></div>;
      })}
      {back > 0 ? <SceneTitle text={scene.title} size={92} start={pull + 2} color={C.clip} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} /> : null}
      {scene.items.map((it, i) => (
        <Sequence key={i} layout="none" from={starts[i]} durationInFrames={Math.round(each)}>
          <Audio src={asset('sfx/ketuk.wav')} volume={0.4} />
          {it.clip && it.clipVolume > 0 ? <Audio src={image(it.clip)} trimBefore={Math.round(it.clipFrom * 30) + starts[i]!} volume={it.clipVolume} /> : null}
        </Sequence>
      ))}
    </Paper>
  );
};
