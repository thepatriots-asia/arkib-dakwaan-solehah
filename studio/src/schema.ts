import {z} from 'zod';

/**
 * Bentuk fail projects/*.json. Satu fail = satu video.
 * Dalam mana-mana teks, *bintang* menandakan perkataan yang ditekankan.
 */
const text = z.string().min(1);
const fraction = z.number().min(0).max(1);
const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)]);

export const sourceSchema = z.strictObject({
  label: text, // dipaparkan di skrin, cth. "EIA, separuh pertama 2025"
  url: z.url().optional(),
  note: z.string().optional(), // catatan semakan; tidak dipaparkan
});

export const assetSchema = z.strictObject({
  file: text, // relatif kepada public/assets/
  credit: text,
  licence: text,
  url: z.url().optional(),
});

export const TRANSITIONS = ['kertas', 'bunga', 'zum', 'sapu', 'potong'] as const;

const base = {
  id: text,
  seconds: z.number().min(1.5).max(40),
  narration: z.string().optional(),
  voice: z.string().optional(), // rakaman untuk babak ini sahaja, relatif kepada public/assets/
  source: sourceSchema.optional(),
  transition: z.enum(TRANSITIONS).optional(), // cara babak ini MASUK
};

const photoKey = z.strictObject({at: fraction, x: fraction, y: fraction, zoom: z.number().min(1).max(6)});

const annotation = z.strictObject({
  x: fraction, // titik pada gambar (0–1)
  y: fraction,
  text,
  start: fraction,
  end: fraction.default(1),
  radius: z.number().min(0).max(400).default(70), // bulatan, px skrin; 0 = tiada
  labelDx: z.number().default(-180), // kedudukan nota berbanding titik, px skrin
  labelDy: z.number().default(-220),
});

const hook = z.strictObject({
  ...base,
  type: z.literal('hook'),
  kicker: z.string().optional(),
  lines: z.array(text).min(1).max(5),
  image: text.optional(), // id dalam "assets"
  camera: z.array(photoKey).min(1).optional(),
});

const headlines = z.strictObject({
  ...base,
  type: z.literal('headlines'),
  title: z.string().optional(),
  items: z
    .array(
      z.strictObject({
        headline: text, // SALIN TEPAT daripada penerbitan
        publication: text,
        date: z.iso.date(),
        url: z.url(), // wajib: tiada pautan, tiada tajuk
        highlight: z.string().optional(), // potongan tepat daripada headline
      }),
    )
    .min(1)
    .max(4),
});

const map = z.strictObject({
  ...base,
  type: z.literal('map'),
  title: z.string().optional(),
  camera: z.array(z.strictObject({at: fraction, center: lonLat, span: z.number().min(0.5).max(200)})).min(1),
  highlight: z.array(z.string()).default([]), // kod ISO 3166 berangka, cth. "458" Malaysia
  routes: z
    .array(
      z.strictObject({
        points: z.array(lonLat).min(2),
        start: fraction,
        end: fraction,
        label: z.string().optional(), // penanda yang bergerak bersama laluan
        ships: z.number().int().min(0).max(60).default(0),
      }),
    )
    .default([]),
  markers: z
    .array(
      z.strictObject({
        at: lonLat,
        label: text,
        start: fraction,
        end: fraction.default(1),
        side: z.enum(['kiri', 'kanan', 'atas', 'bawah']).default('kanan'),
        strong: z.boolean().default(false),
      }),
    )
    .default([]),
  seaLabels: z.array(z.strictObject({at: lonLat, label: text, start: fraction.default(0), end: fraction.default(1)})).default([]),
});

const number = z.strictObject({
  ...base,
  type: z.literal('number'),
  title: z.string().optional(),
  from: z.number().default(0),
  value: z.number(),
  decimals: z.number().int().min(0).max(3).default(0),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  label: text,
  pictogram: z.strictObject({count: z.number().int().min(1).max(400), label: text}).optional(),
  takeaway: z.string().optional(),
});

const bars = z.strictObject({
  ...base,
  type: z.literal('bars'),
  title: text,
  unit: text,
  decimals: z.number().int().min(0).max(3).default(1),
  items: z.array(z.strictObject({name: text, value: z.number().min(0), highlight: z.boolean().default(false), note: z.string().optional()})).min(2).max(7),
});

const timeline = z.strictObject({
  ...base,
  type: z.literal('timeline'),
  title: z.string().optional(),
  events: z.array(z.strictObject({year: z.number(), date: z.string().optional(), title: text, text: z.string().optional()})).min(2).max(8),
});

const compare = z.strictObject({
  ...base,
  type: z.literal('compare'),
  title: text,
  unit: text,
  decimals: z.number().int().min(0).max(3).default(0),
  items: z.array(z.strictObject({name: text, value: z.number().positive(), stat: z.string().optional()})).length(2),
  footnote: z.string().default('Rajah skematik. Lebar dilukis ikut skala.'),
});

const diagram = z.strictObject({
  ...base,
  type: z.literal('diagram'),
  title: text,
  kind: z.enum(['corong', 'rantai']),
  // corong: aliran melalui laluan sempit; blockAt = saat (pecahan) laluan tersekat
  labels: z.tuple([text, text, text]).optional(),
  blockAt: fraction.optional(),
  blockLabel: z.string().default('Tersekat'),
  // rantai: sebab → akibat
  steps: z.array(z.strictObject({title: text, text: z.string().optional()})).min(2).max(5).optional(),
});

const photo = z.strictObject({
  ...base,
  type: z.literal('photo'),
  image: text,
  foreground: text.optional(), // id aset PNG lut sinar untuk paralaks
  camera: z.array(photoKey).min(1),
  annotations: z.array(annotation).default([]),
});

const kinetic = z.strictObject({
  ...base,
  type: z.literal('kinetic'),
  lines: z.array(text).min(1).max(8),
  attribution: z.string().optional(),
  dark: z.boolean().default(false),
});

const closing = z.strictObject({
  ...base,
  type: z.literal('closing'),
  title: text,
  handle: text,
  disclosure: text,
  sources: z.array(text).max(8).optional(), // kosong = dikumpul automatik
});

export const sceneSchema = z.discriminatedUnion('type', [hook, headlines, map, number, bars, timeline, compare, diagram, photo, kinetic, closing]);

export const projectSchema = z.strictObject({
  title: text,
  kind: z.enum(['penuh', 'demo']), // penuh = 60–120 saat; demo = bebas (≤ 60)
  durationSeconds: z.number().optional(), // jika kosong: ikut jumlah babak / rakaman suara
  voiceover: z.string().optional(), // satu rakaman untuk seluruh video
  subtitles: z.string().optional(), // fail .srt; menggantikan sari kata automatik
  music: z.strictObject({file: text, volume: fraction.default(0.12), credit: text, licence: text}).optional(),
  sfx: z.boolean().default(true),
  assets: z.record(z.string(), assetSchema).default({}),
  scenes: z.array(sceneSchema).min(1),
});

export type Project = z.infer<typeof projectSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type SceneOf<T extends Scene['type']> = Extract<Scene, {type: T}>;
export type TransitionKind = (typeof TRANSITIONS)[number];
