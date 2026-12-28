import type {Slot} from './timing';
import {FPS} from './timing';

export type Word = {text: string; strong: boolean};
export type Cue = {from: number; to: number; words: Word[]; second?: boolean};

/** "Lebarnya *2.7 km* sahaja" → perkataan dengan tanda penekanan. */
export const parseRich = (input: string): Word[] => {
  const words: Word[] = [];
  input.split('*').forEach((part, i) => {
    const strong = i % 2 === 1;
    const glue = i > 0 && part.length > 0 && !/^\s/.test(part) && !/\s$/.test(input.split('*')[i - 1] ?? ' ') && !strong;
    part.split(/\s+/).filter(Boolean).forEach((text, j) => {
      // Tanda baca selepas penekanan ("*Melaka*,") kekal pada perkataan sebelumnya.
      if (j === 0 && glue && words.length && /^[^\p{L}\p{N}]+$/u.test(text)) words[words.length - 1]!.text += text;
      else words.push({text, strong});
    });
  });
  return words;
};

export const plain = (input: string) => input.replaceAll('*', '');

/** Pecah narasi kepada sari kata pendek pada sempadan frasa. */
export const chunkWords = (words: Word[], max = 52): Word[][] => {
  const phrases: Word[][] = [[]];
  for (const w of words) {
    phrases[phrases.length - 1]!.push(w);
    if (/[.?!,;:—]["”’]?$/.test(w.text)) phrases.push([]);
  }
  const len = (ws: Word[]) => ws.reduce((n, w) => n + w.text.length + 1, -1);
  const out: Word[][] = [];
  for (const p of phrases.filter((x) => x.length)) {
    const last = out[out.length - 1];
    const ended = last && /[.?!]["”’]?$/.test(last[last.length - 1]!.text);
    if (last && !ended && len(last) + 1 + len(p) <= max) {
      last.push(...p);
      continue;
    }
    const parts = Math.ceil(len(p) / max);
    const goal = len(p) / parts;
    let cur: Word[] = [];
    // Frasa yang ditekankan tidak dipecahkan antara dua sari kata.
    const units: Word[][] = [];
    for (const w of p) {
      const u = units[units.length - 1];
      if (u?.[0]!.strong && w.strong && len(u) + 1 + w.text.length <= max) u.push(w);
      else units.push([w]);
    }
    for (const u of units) {
      if (cur.length && len(cur) + 1 + len(u) > max) {
        out.push(cur);
        cur = [];
      }
      cur.push(...u);
      if (parts > 1 && len(cur) >= goal) {
        out.push(cur);
        cur = [];
      }
    }
    if (cur.length) out.push(cur);
  }
  return out;
};

/** Masa sari kata ikut kadar aksara, dalam tempoh bercakap setiap babak. */
export const cuesFromNarration = (scenes: {narration?: string; captions?: {from: number; to: number; text: string; kedua?: boolean}[]}[], slots: Slot[], speech: ({lead: number; seconds: number} | undefined)[] = []): Cue[] =>
  scenes.flatMap((scene, i) => {
    const slot = slots[i]!;
    if (!scene.narration) return [];
    // Masa sebenar daripada rakaman, jika ada; jika tidak, dianggar ikut panjang ayat.
    if (scene.captions && speech[i]) {
      const at = (s: number) => slot.start + Math.round((speech[i]!.lead + s) * FPS);
      return scene.captions.map((c) => ({from: at(c.from), to: Math.min(slot.start + slot.frames, at(c.to)), words: parseRich(c.text), ...(c.kedua ? {second: true} : {})}));
    }
    const chunks = chunkWords(parseRich(scene.narration));
    const lead = Math.round((speech[i]?.lead ?? 0.1) * FPS);
    const span = speech[i] ? Math.round(speech[i]!.seconds * FPS) : slot.frames - lead - 2;
    const weights = chunks.map((c) => c.reduce((n, w) => n + w.text.length + 1, 0) + (/[.?!]$/.test(c[c.length - 1]!.text) ? 6 : 2));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    return chunks.map((words, j) => {
      const from = slot.start + lead + Math.round((acc / total) * span);
      acc += weights[j]!;
      const end = slot.start + lead + Math.round((acc / total) * span);
      return {from, to: j === chunks.length - 1 ? Math.min(slot.start + slot.frames, end + 12) : end, words};
    });
  });

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** Bingkai (mutlak) apabila `phrase` mula disebut; undefined jika tiada dalam sari kata. */
export const phraseFrame = (cues: Cue[], phrase: string): number | undefined => {
  const spoken = cues.flatMap((c) => {
    const total = c.words.reduce((n, w) => n + w.text.length + 1, 0);
    let acc = 0;
    return c.words.map((w) => {
      const frame = Math.round(c.from + (acc / total) * (c.to - c.from));
      acc += w.text.length + 1;
      return {key: norm(w.text), frame};
    });
  });
  const wanted = phrase.split(/\s+/).map(norm).filter(Boolean);
  const i = spoken.findIndex((_, k) => wanted.every((w, j) => spoken[k + j]?.key === w));
  return i < 0 ? undefined : spoken[i]!.frame;
};
