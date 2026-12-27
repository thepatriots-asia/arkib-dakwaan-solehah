import type {Slot} from './timing';
import {FPS} from './timing';

export type Word = {text: string; strong: boolean};
export type Cue = {from: number; to: number; words: Word[]};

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
    for (const w of p) {
      if (cur.length && len(cur) + 1 + w.text.length > max) {
        out.push(cur);
        cur = [];
      }
      cur.push(w);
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
export const cuesFromNarration = (scenes: {narration?: string}[], slots: Slot[], speech: ({lead: number; seconds: number} | undefined)[] = []): Cue[] =>
  scenes.flatMap((scene, i) => {
    const slot = slots[i]!;
    if (!scene.narration) return [];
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
