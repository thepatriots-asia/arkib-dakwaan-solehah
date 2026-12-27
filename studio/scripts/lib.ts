import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ALL_FORMATS, FilePathSource, Input} from 'mediabunny';
import {parseRich, phraseFrame, plain} from '../src/captions.ts';
import {projectSchema, type Project} from '../src/schema.ts';
import {resolveSeconds, toSlots, type Slot} from '../src/timing.ts';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ASSETS = path.join(ROOT, 'public/assets');
export const projectIds = () => fs.readdirSync(path.join(ROOT, 'projects')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();

export type Report = {id: string; errors: string[]; warnings: string[]; project?: Project; slots?: Slot[]};

const audioSeconds = async (file: string) => new Input({source: new FilePathSource(path.join(ASSETS, file)), formats: ALL_FORMATS}).computeDuration();

/** Peraturan editorial dan teknikal. Ralat menghentikan render. */
export const checkProject = async (id: string, raw: unknown, override?: number): Promise<Report> => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) {
    return {id, warnings, errors: parsed.error.issues.map((i) => `${i.path.join('.') || '(fail)'}: ${i.message}`)};
  }
  const project = parsed.data;
  const exists = (f: string | undefined, what: string) => {
    if (!f) return false;
    if (path.relative(ASSETS, path.resolve(ASSETS, f)).startsWith('..') || !fs.existsSync(path.join(ASSETS, f))) {
      errors.push(`${what}: fail "public/assets/${f}" tidak dijumpai.`);
      return false;
    }
    return true;
  };
  for (const [k, a] of Object.entries(project.assets)) exists(a.file, `Aset "${k}"`);
  exists(project.subtitles, 'Sari kata');
  exists(project.music?.file, 'Muzik');

  const ids = new Set<string>();
  project.scenes.forEach((s, i) => {
    const at = `Babak "${s.id}"`;
    if (ids.has(s.id)) errors.push(`${at}: id berulang.`);
    ids.add(s.id);
    // Fakta mesti bersumber.
    const needs = ['map', 'number', 'bars', 'timeline', 'compare', 'photo', 'network', 'level', 'split', 'checklist', 'calendar'].includes(s.type);
    const spoken = [s.narration ?? '', ...('lines' in s ? s.lines : [])].map(plain).join(' ');
    if (!s.source && s.type !== 'closing' && s.type !== 'headlines' && s.type !== 'tv' && (needs || /\d/.test(spoken))) errors.push(`${at}: mengandungi fakta atau angka tetapi tiada "source".`);
    if (s.type === 'kinetic' && s.attribution && !s.source) errors.push(`${at}: petikan memerlukan "source".`);
    if (s.source && !s.source.url) warnings.push(`${at}: sumber tiada pautan "url" untuk semakan.`);
    if (s.type === 'tv') s.items.forEach((h) => h.clip && !project.assets[h.clip] && errors.push(`${at}: klip "${h.clip}" tiada dalam "assets" (kredit dan kebenaran wajib).`));
    if (s.type === 'tv') s.items.forEach((h) => !h.clip && !(h.headline && h.date) && errors.push(`${at}: "${h.place}" memerlukan klip, atau tajuk dan tarikh.`));
    if (s.type === 'headlines' || s.type === 'tv') s.items.forEach((h) => {
      if (h.highlight && !h.headline?.includes(h.highlight)) errors.push(`${at}: "highlight" mesti petikan tepat daripada tajuk "${h.headline}".`);
    });
    for (const key of ['image', 'foreground'] as const) {
      const v = (s as Record<string, unknown>)[key];
      if (typeof v === 'string' && !project.assets[v]) errors.push(`${at}: aset "${v}" tiada dalam "assets" (kredit dan lesen wajib).`);
    }
    if (s.captions) {
      if (!s.voice) errors.push(`${at}: "captions" memerlukan "voice".`);
      if (s.captions.map((c) => c.text).join(' ') !== s.narration) errors.push(`${at}: "captions" tidak sama dengan "narration".`);
      s.captions.forEach((c, j, all) => (c.to <= c.from || (j && c.from < all[j - 1]!.to - 0.001)) && errors.push(`${at}: masa sari kata ${j + 1} bertindih atau terbalik.`));
    }
    // Setiap isyarat mesti disebut dalam narasi babak itu, jika tidak animasi terlepas masa.
    const whole = parseRich(s.narration ?? '');
    const seek = (v: unknown, key = ''): void => {
      if (typeof v === 'string') {
        if (/cue$/i.test(key) && phraseFrame([{from: 0, to: 1, words: whole}], v) === undefined) errors.push(`${at}: isyarat "${v}" tiada dalam narasi.`);
      } else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => seek(x, k));
    };
    seek(s);
    if ('camera' in s && s.camera) s.camera.forEach((k, j, all) => j && k.at <= all[j - 1]!.at && errors.push(`${at}: "camera.at" mesti menaik.`));
    if (s.type === 'timeline') s.events.forEach((e, j, all) => j && e.year <= all[j - 1]!.year && errors.push(`${at}: tahun mesti menaik.`));
    if (s.type === 'map') s.routes.forEach((r) => r.end <= r.start && errors.push(`${at}: "end" laluan mesti selepas "start".`));
    if (s.type === 'diagram' && s.kind === 'rantai' && !s.steps) errors.push(`${at}: rajah "rantai" memerlukan "steps".`);
    const prev = project.scenes[i - 1];
    if (prev && i > 1 && s.transition && s.transition === prev.transition && s.transition !== 'potong') warnings.push(`${at}: peralihan "${s.transition}" berulang berturut-turut.`);
    if (project.voiceover && s.voice) errors.push(`${at}: guna "voiceover" ATAU "voice" setiap babak, bukan kedua-duanya.`);
  });
  const last = project.scenes[project.scenes.length - 1]!;
  if (last.type !== 'closing') warnings.push('Tiada kad penutup: letak sumber dan pendedahan tajaan dalam kapsyen.');

  let slots: Slot[] | undefined;
  try {
    const read = async (f: string | undefined, what: string) => {
      if (!f || !exists(f, what)) return undefined;
      return audioSeconds(f).catch(() => {
        errors.push(`${what}: "${f}" tidak boleh dibaca. Gunakan M4A, MP3, WAV atau OGG.`);
        return undefined;
      });
    };
    const voiceover = await read(project.voiceover, 'Rakaman suara');
    const sceneVoice = await Promise.all(project.scenes.map((s) => read(s.voice, `Suara babak "${s.id}"`)));
    const seconds = resolveSeconds(project, {voiceover, sceneVoice}, override);
    slots = toSlots(seconds, project.scenes);
    project.scenes.forEach((s, i) => {
      if (!s.narration || sceneVoice[i]) return;
      const words = plain(s.narration).split(/\s+/).length;
      const rate = words / seconds[i]!;
      if (rate > 4) warnings.push(`Babak "${s.id}": ${words} perkataan dalam ${seconds[i]!.toFixed(1)}s terlalu laju untuk dibaca.`);
    });
  } catch (e) {
    errors.push((e as Error).message);
  }
  return {id, errors, warnings, project, slots};
};

export const loadAndCheck = (id: string, override?: number): Promise<Report> => {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects', `${id}.json`), 'utf8'));
  } catch (e) {
    const known = projectIds().includes(id);
    return Promise.resolve({id, warnings: [], errors: [known ? `JSON tidak sah: ${(e as Error).message}` : `Projek "${id}" tidak wujud. Pilihan: ${projectIds().join(', ')}`]});
  }
  return checkProject(id, raw, override);
};

/** Skrip bacaan untuk rakaman suara di telefon. */
export const readingScript = (r: Report) =>
  r.project!.scenes
    .map((s, i) => (s.narration ? `### ${i + 1}. ${s.id} (${(r.slots![i]!.frames / 30).toFixed(1)}s)\n\n${plain(s.narration)}\n` : ''))
    .filter(Boolean)
    .join('\n');
