import {AbsoluteFill, Audio, Sequence, useCurrentFrame} from 'remotion';
import type {Cue} from './captions';
import {asset, SceneContext} from './components/base';
import {BarChart, BigNumber} from './components/Charts';
import {ComparisonDiagram, ConceptDiagram} from './components/Diagrams';
import {Guides, SourceLabel, Subtitles} from './components/Overlay';
import {PhotoStory} from './components/Photo';
import {Timeline} from './components/Timeline';
import {SceneTransition} from './components/Transition';
import {ClosingCard, HeadlineCollage, KineticType, OpeningHook} from './components/Type';
import {WorldMap} from './components/WorldMap';
import {CalendarMarks, Checklist, Contrast, Cutouts, Network, PeopleCounter, SafetyTips, SplitScreen, ThreatLevel} from './components/Explain';
import {Globe} from './three/Globe';
import {TvWall} from './three/TvWall';
import {projects} from './projects';
import type {Project, Scene} from './schema';
import {C} from './theme';
import {FPS, TRANSITION_FRAMES, VOICE_LEAD, type Slot} from './timing';

export type FilmProps = {projectId: string; durationOverride?: number; guides?: boolean; slots?: Slot[]; cues?: Cue[]};

const collect = (project: Project) => {
  const sources = [
    ...new Set(project.scenes.flatMap((s) => [...(s.source ? [s.source.label] : []), ...(s.type === 'headlines' || s.type === 'tv' ? [s.items.map((i) => i.publication).join(', ')] : [])])),
  ];
  const credits = Object.values(project.assets).map((a) => `${a.credit} (${a.licence})`);
  if (project.scenes.some((s) => s.type === 'map')) credits.push('Natural Earth (domain awam)');
  if (project.music) credits.push(`Muzik: ${project.music.credit} (${project.music.licence})`);
  return {sources, credits: [...new Set(credits)]};
};

const renderScene = (scene: Scene, project: Project) => {
  switch (scene.type) {
    case 'hook': return <OpeningHook scene={scene} />;
    case 'tv': return <TvWall scene={scene} />;
    case 'headlines': return <HeadlineCollage scene={scene} />;
    case 'map': return scene.glob ? <Globe scene={scene} /> : <WorldMap scene={scene} />;
    case 'number': return <BigNumber scene={scene} />;
    case 'bars': return <BarChart scene={scene} />;
    case 'timeline': return <Timeline scene={scene} />;
    case 'compare': return <ComparisonDiagram scene={scene} />;
    case 'diagram': return <ConceptDiagram scene={scene} />;
    case 'photo': return <PhotoStory scene={scene} />;
    case 'kinetic': return <KineticType scene={scene} />;
    case 'cutouts': return <Cutouts scene={scene} />;
    case 'network': return <Network scene={scene} />;
    case 'contrast': return <Contrast scene={scene} />;
    case 'level': return <ThreatLevel scene={scene} />;
    case 'split': return <SplitScreen scene={scene} />;
    case 'checklist': return <Checklist scene={scene} />;
    case 'calendar': return <CalendarMarks scene={scene} />;
    case 'people': return <PeopleCounter scene={scene} />;
    case 'safety': return <SafetyTips scene={scene} />;
    case 'closing': {
      const c = collect(project);
      return <ClosingCard scene={scene} sources={scene.sources ?? c.sources} credits={c.credits} />;
    }
  }
};

export const Film: React.FC<FilmProps> = ({projectId, slots = [], cues = [], guides}) => {
  const project = projects[projectId]!;
  const frame = useCurrentFrame();
  // 0 semasa bercakap, 1 semasa tiada narasi: muzik naik di ruang kosong.
  const quiet = Math.min(1, Math.max(0, (Math.min(...cues.map((c) => Math.max(c.from - frame, frame - c.to)), 30) - 4) / 16));
  return (
    <AbsoluteFill style={{backgroundColor: C.ink}}>
      {project.scenes.map((scene, i) => {
        const slot = slots[i]!;
        const next = slots[i + 1];
        return (
          <Sequence key={scene.id} name={`${scene.type}: ${scene.id}`} from={slot.start} durationInFrames={slot.frames + (next ? TRANSITION_FRAMES : 0)}>
            <SceneContext.Provider value={{frames: slot.frames, assets: project.assets, start: slot.start, cues: cues.filter((c) => c.from >= slot.start && c.from < slot.start + slot.frames)}}>
              <SceneTransition enter={slot.transition} exit={next?.transition} frames={slot.frames}>
                {renderScene(scene, project)}
              </SceneTransition>
            </SceneContext.Provider>
          </Sequence>
        );
      })}
      {project.scenes.map((scene, i) => {
        const label = (scene.type === 'headlines' || scene.type === 'tv') && !scene.source ? scene.items.map((x) => x.publication).join(', ') : scene.source?.label;
        return label && scene.type !== 'closing' ? (
          <Sequence key={scene.id} name={`sumber: ${scene.id}`} from={slots[i]!.start} durationInFrames={slots[i]!.frames}>
            <SourceLabel text={label} frames={slots[i]!.frames} />
          </Sequence>
        ) : null;
      })}
      {/* Pembuka TV: tajuk besar sudah memaparkan ayat yang disebut. */}
      <Subtitles cues={cues.filter((c) => !project.scenes.some((x, i) => x.type === 'tv' && c.from >= slots[i]!.start && c.from < slots[i]!.start + slots[i]!.frames))} />
      {project.voiceover ? <Audio src={asset(project.voiceover)} /> : null}
      {project.scenes.map((s, i) =>
        s.voice ? (
          <Sequence key={s.id} name={`suara: ${s.id}`} from={slots[i]!.start + Math.round(VOICE_LEAD * FPS)}>
            <Audio src={asset(s.voice)} />
          </Sequence>
        ) : null,
      )}
      {project.music ? <Audio src={asset(project.music.file)} volume={Math.min(1, project.music.volume * (1 + 1.2 * quiet))} loop /> : null}
      {project.sfx
        ? slots.slice(1).map((s, i) => (
            <Sequence key={i} name="kesan bunyi" from={s.start} durationInFrames={20}>
              <Audio src={asset(`sfx/${{kertas: 'kertas', sapu: 'pen', zum: 'kertas', bunga: 'kertas', potong: 'ketuk'}[s.transition]}.wav`)} volume={0.22} />
            </Sequence>
          ))
        : null}
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
