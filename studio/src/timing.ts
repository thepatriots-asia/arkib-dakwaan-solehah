import type {Project, Scene, TransitionKind} from './schema';

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const TRANSITION_FRAMES = 16;
export const MIN_SECONDS = 60;
export const MAX_SECONDS = 120;
export const VOICE_LEAD = 0.25; // senyap sebelum suara babak
const VOICE_TAIL = 0.45;
const MIN_SCENE = 1.5;

export type Slot = {start: number; frames: number; transition: TransitionKind};

export class TimingError extends Error {}

/** Tentukan panjang setiap babak. Rakaman suara tidak pernah dipotong. */
export const resolveSeconds = (
  project: Pick<Project, 'kind' | 'durationSeconds'> & {scenes: Pick<Scene, 'id' | 'seconds'>[]},
  audio: {sceneVoice?: (number | undefined)[]; voiceover?: number} = {},
  override?: number,
): number[] => {
  const floors = project.scenes.map((s, i) => {
    const v = audio.sceneVoice?.[i];
    return v ? v + VOICE_LEAD + VOICE_TAIL : Math.min(MIN_SCENE, s.seconds);
  });
  const natural = project.scenes.map((s, i) => Math.max(s.seconds, floors[i]!));
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const voiceNeeds = audio.voiceover ? audio.voiceover + 1 : 0;
  const target = override ?? project.durationSeconds ?? (audio.voiceover ? voiceNeeds : sum(natural));
  const fmt = (n: number) => n.toFixed(1);

  if (project.kind === 'penuh' && (target < MIN_SECONDS - 0.05 || target > MAX_SECONDS + 0.05)) {
    throw new TimingError(`Tempoh ${fmt(target)}s di luar julat ${MIN_SECONDS}–${MAX_SECONDS}s. Tetapkan "durationSeconds" atau ubah "seconds" babak.`);
  }
  if (project.kind === 'demo' && target > MIN_SECONDS) {
    throw new TimingError(`Projek demo tidak boleh melebihi ${MIN_SECONDS}s (sekarang ${fmt(target)}s).`);
  }
  if (audio.voiceover && target < audio.voiceover) {
    throw new TimingError(`Rakaman suara ${fmt(audio.voiceover)}s lebih panjang daripada tempoh video ${fmt(target)}s.`);
  }
  if (sum(floors) > target + 0.01) {
    throw new TimingError(`Rakaman suara babak perlukan sekurang-kurangnya ${fmt(sum(floors))}s, tetapi tempoh ialah ${fmt(target)}s.`);
  }
  // Cari skala k supaya jumlah max(floor, natural*k) = target.
  let lo = 0;
  let hi = (target / sum(natural)) * 2 + 1;
  for (let i = 0; i < 60; i++) {
    const k = (lo + hi) / 2;
    if (sum(natural.map((n, j) => Math.max(floors[j]!, n * k))) < target) lo = k;
    else hi = k;
  }
  return natural.map((n, j) => Math.max(floors[j]!, n * hi));
};

const CYCLE: TransitionKind[] = ['kertas', 'zum', 'sapu', 'bunga'];

export const toSlots = (seconds: number[], scenes: Pick<Scene, 'transition'>[]): Slot[] => {
  let t = 0;
  let prev: TransitionKind | undefined;
  return seconds.map((s, i) => {
    const start = Math.round(t * FPS);
    t += s;
    let transition = scenes[i]?.transition;
    if (i === 0) transition = 'potong';
    else if (!transition) {
      // Pilih automatik, tidak sama dengan babak sebelum atau selepas.
      const next = scenes[i + 1]?.transition;
      const options = CYCLE.filter((c) => c !== prev && c !== next);
      transition = options[i % options.length]!;
    }
    prev = transition;
    return {start, frames: Math.round(t * FPS) - start, transition};
  });
};
