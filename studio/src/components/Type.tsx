import {AbsoluteFill, Img} from 'remotion';
import {parseRich} from '../captions';
import type {SceneOf} from '../schema';
import {C, CONTENT_WIDTH, F, formatDate, lerp, ramp, SAFE, settle, smooth} from '../theme';
import {asset, highlightStyle, Paper, Rich, SceneTitle, tornClip, useScene} from './base';
import {PhotoStage, usePhotoCamera} from './Photo';

/** Saiz fon supaya baris terpanjang memenuhi lebar kandungan. */
const fit = (line: string, max: number, ratio = 0.53) => Math.min(max, CONTENT_WIDTH / (line.replaceAll('*', '').length * ratio + 0.4));

/** Baris besar; perkataan bertanda * menjadi blok marun yang menghentam masuk. */
const BigLines: React.FC<{lines: string[]; startAt: (i: number) => number; max: number; color: string}> = ({lines, startAt, max, color}) => {
  const {frame} = useScene();
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10}}>
      {lines.map((line, i) => {
        const s = startAt(i);
        const size = fit(line, max);
        return (
          <div key={i} style={{fontFamily: F.display, fontWeight: 800, fontSize: size, lineHeight: 1.06, letterSpacing: '-0.035em', whiteSpace: 'nowrap', color}}>
            {parseRich(line).map((w, j, all) => {
              const p = ramp(frame, s + j * 3, 15, settle);
              const joined = w.strong && all[j + 1]?.strong;
              const right = joined ? 0 : '0.22em';
              if (w.strong) {
                const z = lerp(1.5, 1, ramp(frame, s + j * 3, 10, smooth));
                return (
                  <span key={j} style={{display: 'inline-block', background: C.marun, color: C.clip, padding: '0 0.16em 0.05em', marginRight: right, opacity: ramp(frame, s + j * 3, 5), transform: `scale(${z}) rotate(${(z - 1) * -6}deg)`}}>
                    {w.text}
                  </span>
                );
              }
              return (
                <span key={j} style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: '0.12em', marginBottom: '-0.12em', marginRight: right}}>
                  <span style={{display: 'inline-block', transform: `translateY(${(1 - p) * 115}%)`}}>{w.text}</span>
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

export const OpeningHook: React.FC<{scene: SceneOf<'hook'>}> = ({scene}) => (scene.image ? <PhotoHook scene={scene} /> : <Paper><HookText scene={scene} color={C.ink} /></Paper>);

const PhotoHook: React.FC<{scene: SceneOf<'hook'>}> = ({scene}) => {
  const {image} = useScene();
  const cam = usePhotoCamera(scene.camera ?? [{at: 0, x: 0.5, y: 0.5, zoom: 1.05}, {at: 1, x: 0.5, y: 0.45, zoom: 1.5}], false);
  return (
    <PhotoStage src={image(scene.image!)} cam={cam} shade={0.5}>
      <HookText scene={scene} color={C.clip} />
    </PhotoStage>
  );
};

const HookText: React.FC<{scene: SceneOf<'hook'>; color: string}> = ({scene, color}) => {
  const {frame, at} = useScene();
  const step = Math.min(14, at(0.45) / scene.lines.length);
  return (
    <div style={{position: 'absolute', left: SAFE.left, top: 330, width: CONTENT_WIDTH}}>
      {scene.kicker ? (
        <div style={{fontFamily: F.display, fontWeight: 600, fontSize: 40, color, marginBottom: 22, opacity: ramp(frame, 0, 8)}}>{scene.kicker}</div>
      ) : null}
      {/* Baris pertama sudah kelihatan pada bingkai awal: tontonan ditentukan dalam saat pertama. */}
      <BigLines lines={scene.lines} startAt={(i) => -6 + i * step} max={230} color={color} />
    </div>
  );
};

export const KineticType: React.FC<{scene: SceneOf<'kinetic'>}> = ({scene}) => {
  const {frame, at, t} = useScene();
  const n = scene.lines.length;
  const color = scene.dark ? C.clip : C.ink;
  return (
    <Paper color={scene.dark ? C.marunDeep : C.paper}>
      <div style={{position: 'absolute', left: SAFE.left, top: SAFE.top + 60, height: SAFE.contentBottom - SAFE.top - 60, width: CONTENT_WIDTH, display: 'flex', flexDirection: 'column', justifyContent: 'center', transform: `scale(${1 + t * 0.03})`, transformOrigin: '0 50%'}}>
        <BigLines lines={scene.lines} startAt={(i) => 3 + (i * at(0.62)) / n} max={Math.min(260, 900 / (n * 1.14))} color={color} />
        {scene.attribution ? (
          <div style={{fontFamily: F.news, fontStyle: 'italic', fontWeight: 500, fontSize: 42, lineHeight: 1.25, color, marginTop: 44, opacity: ramp(frame, at(0.62), 14)}}>{scene.attribution}</div>
        ) : null}
      </div>
    </Paper>
  );
};

/** Keratan tajuk sebenar. Susun atur kita sendiri, bukan tiruan rupa akhbar asal. */
export const HeadlineCollage: React.FC<{scene: SceneOf<'headlines'>}> = ({scene}) => {
  const {frame, at, say} = useScene();
  const n = scene.items.length;
  const W = 850;
  const rots = [-2.2, 1.6, -1.3, 2];
  const xs = [58, 116, 66, 104];
  const top = scene.title ? 370 : 180;
  const chars = scene.items.reduce((a, it) => a + it.headline.length, 0);
  const noteAt = say(scene.items[n - 1]!.cue, at(0.6)) + 16;
  const summaries = scene.items.filter((it) => it.summary).length;
  const bottom = SAFE.contentBottom - (scene.note ? 110 : 0);
  const tight = Math.min(1, Math.sqrt(((bottom - top - n * 142 - summaries * 52) * 760) / (chars * 60 * 60 * 0.62)));
  const size = (h: string) => (h.length > 70 ? 56 : h.length > 40 ? 62 : 76) * tight;
  return (
    <Paper color={C.marunDeep}>
      {scene.title ? <SceneTitle text={scene.title} color={C.clip} size={62} style={{position: 'absolute', left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH}} /> : null}
      <div style={{position: 'absolute', left: 0, right: 0, top, height: bottom - top, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6}}>
        {scene.items.map((it, i) => {
          const s = say(it.cue, at((i * 0.62) / n) + 2);
          const p = ramp(frame, s, 17, settle);
          const drift = (frame - s) * 0.12 * (i % 2 ? -1 : 1);
          const hl = ramp(frame, s + 14, 18, smooth);
          const k = it.highlight ? it.headline.indexOf(it.highlight) : -1;
          return (
            <div key={i} style={{marginLeft: xs[i], width: W, opacity: ramp(frame, s, 4), filter: `drop-shadow(0 ${lerp(50, 14, p)}px ${lerp(40, 14, p)}px rgba(0,0,0,.45))`, transform: `translate(${drift + (1 - p) * (i % 2 ? 420 : -420)}px,${(1 - p) * 260}px) rotate(${lerp(rots[i]! * 5, rots[i]!, p)}deg) scale(${lerp(1.25, 1, p)})`}}>
              <div style={{position: 'relative', overflow: 'hidden', background: C.clip, clipPath: tornClip(`${scene.id}${i}`), padding: n > 3 ? '24px 48px 28px' : '32px 48px 40px'}}>
                <Img src={asset('tekstur/kertas.jpg')} style={{position: 'absolute', left: 0, top: 0, width: W, height: 1500, mixBlendMode: 'multiply'}} />
                <div style={{position: 'relative', display: 'flex', justifyContent: 'space-between', fontFamily: F.display, fontSize: 29, color: C.inkSoft, borderBottom: `3px solid ${C.ink}`, paddingBottom: 12, marginBottom: 18}}>
                  <b style={{color: C.ink, fontWeight: 800}}>{it.publication}</b>
                  <span>{formatDate(it.date)}</span>
                </div>
                <div style={{position: 'relative', fontFamily: F.news, fontWeight: 600, fontSize: size(it.headline), lineHeight: 1.1, letterSpacing: '-0.015em', color: C.ink}}>
                  {k >= 0 ? (
                    <>
                      {it.headline.slice(0, k)}
                      <span style={{...highlightStyle(C.mark, hl), marginLeft: 0, marginRight: 0, padding: 0}}>{it.highlight}</span>
                      {it.headline.slice(k + it.highlight!.length)}
                    </>
                  ) : (
                    it.headline
                  )}
                </div>
                {it.summary ? <div style={{position: 'relative', fontFamily: F.display, fontWeight: 600, fontSize: 30, lineHeight: 1.2, color: C.marun, marginTop: 12}}>{it.summary}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
      {scene.note ? (
        <div style={{position: 'absolute', left: SAFE.left, width: CONTENT_WIDTH, top: SAFE.contentBottom - 74, textAlign: 'center', fontFamily: F.display, fontWeight: 800, fontSize: 38, lineHeight: 1.15, color: C.clip, opacity: ramp(frame, noteAt, 12)}}>
          <Rich text={scene.note} start={noteAt + 8} strongColor={C.ink} />
        </div>
      ) : null}
    </Paper>
  );
};

/** Kad penutup: kesimpulan, sumber, kredit imej dan pendedahan. */
export const ClosingCard: React.FC<{scene: SceneOf<'closing'>; sources: string[]; credits: string[]}> = ({scene, sources, credits}) => {
  const {frame, at} = useScene();
  const row = (i: number) => {
    const p = ramp(frame, at(0.18) + i * 4, 14);
    return {opacity: p, transform: `translateY(${(1 - p) * 24}px)`};
  };
  const head = {fontFamily: F.display, fontWeight: 800, fontSize: 33, color: C.marun, marginBottom: 8};
  const small = sources.length + credits.length > 7 ? 27 : 33;
  const body = {fontFamily: F.display, fontSize: small, lineHeight: 1.35, color: C.ink};
  return (
    <Paper>
      <AbsoluteFill style={{left: SAFE.left, top: SAFE.top, width: CONTENT_WIDTH, height: (scene.narration ? SAFE.contentBottom + 30 : 1500) - SAFE.top, display: 'flex', flexDirection: 'column'}}>
        <SceneTitle text={scene.title} size={scene.title.length > 40 ? 72 : 104} start={-4} />
        <div style={{height: 5, background: C.ink, width: CONTENT_WIDTH * ramp(frame, at(0.12), 20, smooth), margin: '44px 0 34px'}} />
        <div style={row(0)}>
          <div style={head}>Sumber</div>
          <div style={body}>{sources.map((s) => <div key={s}>{s}</div>)}</div>
        </div>
        {credits.length ? (
          <div style={{...row(1), marginTop: 26}}>
            <div style={head}>Imej, klip dan data peta</div>
            <div style={body}>{credits.map((s) => <div key={s}>{s}</div>)}</div>
          </div>
        ) : null}
        <div style={{...row(2), marginTop: 26}}>
          <div style={head}>Pendedahan</div>
          <div style={body}>{scene.disclosure}</div>
        </div>
        <div style={{...row(3), marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 30}}>
          <Img src={asset('jenama/logo.jpg')} style={{width: 150, height: 150, borderRadius: '50%'}} />
          <div style={{fontFamily: F.display, fontWeight: 800, fontSize: 52, letterSpacing: '-0.02em', color: C.ink}}>{scene.handle}</div>
        </div>
      </AbsoluteFill>
    </Paper>
  );
};
