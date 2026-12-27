import {parseSrt} from '@remotion/captions';
import {ALL_FORMATS, Input, UrlSource} from 'mediabunny';
import {Composition, type CalculateMetadataFunction} from 'remotion';
import {cuesFromNarration, parseRich} from './captions';
import {asset} from './components/base';
import {Film, type FilmProps} from './Film';
import {projects} from './projects';
import {FPS, HEIGHT, resolveSeconds, toSlots, VOICE_LEAD, WIDTH} from './timing';

const audioSeconds = async (file: string) => {
  try {
    const input = new Input({source: new UrlSource(new URL(asset(file), window.location.href)), formats: ALL_FORMATS});
    return await input.computeDuration();
  } catch (e) {
    throw new Error(`Tidak dapat membaca rakaman "${file}". Gunakan M4A, MP3, WAV atau OGG. (${(e as Error).message})`);
  }
};

const calculate: CalculateMetadataFunction<FilmProps> = async ({props}) => {
  const project = projects[props.projectId]!;
  const voiceover = project.voiceover ? await audioSeconds(project.voiceover) : undefined;
  const sceneVoice = await Promise.all(project.scenes.map((s) => (s.voice ? audioSeconds(s.voice) : undefined)));
  const slots = toSlots(resolveSeconds(project, {voiceover, sceneVoice}, props.durationOverride), project.scenes);
  const cues = project.subtitles
    ? parseSrt({input: await fetch(asset(project.subtitles)).then((r) => r.text())}).captions.map((c) => ({
        from: Math.round((c.startMs / 1000) * FPS),
        to: Math.round((c.endMs / 1000) * FPS),
        words: parseRich(c.text),
      }))
    : cuesFromNarration(project.scenes, slots, sceneVoice.map((v) => (v ? {lead: VOICE_LEAD, seconds: v} : undefined)));
  const last = slots[slots.length - 1]!;
  return {durationInFrames: last.start + last.frames, props: {...props, slots, cues}, defaultOutName: props.projectId};
};

export const Root: React.FC = () => (
  <>
    {Object.keys(projects).map((id) => (
      <Composition key={id} id={id} component={Film} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FPS} defaultProps={{projectId: id} as FilmProps} calculateMetadata={calculate} />
    ))}
  </>
);
