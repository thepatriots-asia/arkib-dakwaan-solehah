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

/** Perkataan dalam narasi babak yang mencetuskan animasi, cth. "sembilan bank". */
const cue = z.string().min(1).optional();

/** `"tigaD": true` melukis babak sebagai diorama 3D. */
const tigaD = z.boolean().default(false);

export const TRANSITIONS = ['kertas', 'bunga', 'zum', 'sapu', 'potong'] as const;

const base = {
  id: text,
  seconds: z.number().min(1.5).max(40),
  narration: z.string().optional(),
  /** Sari kata bermasa (saat dari mula "voice"). Mesti sama dengan "narration". */
  captions: z.array(z.strictObject({from: z.number().min(0), to: z.number().positive(), text, /** Penutur kedua: kotak sari kata berwarna aprikot. */ kedua: z.boolean().optional()})).min(1).optional(),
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
        date: z.union([z.iso.date(), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]), // YYYY-MM jika hari tidak dapat disahkan
        url: z.url(), // wajib: tiada pautan, tiada tajuk
        highlight: z.string().optional(), // potongan tepat daripada headline
        summary: z.string().optional(), // ringkasan kami, dipaparkan berasingan daripada tajuk
        cue,
      }),
    )
    .min(1)
    .max(4),
  note: z.string().optional(), // penjelasan penting di bawah keratan
});

const tv = z.strictObject({
  ...base,
  type: z.literal('tv'),
  title: text, // soalan selepas kamera undur
  items: z
    .array(
      z.strictObject({
        place: text, // cth. "Korea Selatan"
        headline: text.optional(), // SALIN TEPAT daripada stesen, dalam bahasa asal; wajib jika tiada klip
        translation: z.string().optional(),
        highlight: z.string().optional(),
        publication: text, // stesen TV
        date: z.union([z.iso.date(), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]).optional(), // wajib jika tiada klip
        url: z.url(),
        clip: text.optional(), // id video dalam "assets" (kredit dan kebenaran wajib); menggantikan kad teks, dengan label "Ihsan <publication>"
        clipFrom: z.number().min(0).default(0), // saat mula dalam klip
        clipY: fraction.default(0.5), // bahagian klip menegak yang kelihatan: 0 = atas, 1 = bawah
        clipVolume: fraction.default(0.6),
      }),
    )
    .length(3),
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
        cue,
        strong: z.boolean().default(false),
      }),
    )
    .default([]),
  glob: z.boolean().default(false), // glob 3D; "routes" dan "seaLabels" hanya untuk peta rata
  seaLabels: z.array(z.strictObject({at: lonLat, label: text, start: fraction.default(0), end: fraction.default(1)})).default([]),
});

const number = z.strictObject({
  ...base,
  type: z.literal('number'),
  tigaD,
  title: z.string().optional(),
  from: z.number().default(0),
  value: z.number(),
  decimals: z.number().int().min(0).max(3).default(0),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  label: text,
  pictogram: z.strictObject({count: z.number().int().min(1).max(400), label: text, shape: z.enum(['kapal', 'kad']).default('kapal'), counter: z.boolean().default(true)}).optional(),
  takeaway: z.string().optional(),
  cue, // bila nombor mula bergerak
});

const bars = z.strictObject({
  ...base,
  type: z.literal('bars'),
  tigaD, // bank 3D di bawah carta sehingga "stamp" muncul
  title: text,
  unit: text,
  decimals: z.number().int().min(0).max(3).default(1),
  items: z.array(z.strictObject({name: text, value: z.number().min(0), highlight: z.boolean().default(false), note: z.string().optional(), cue})).min(2).max(7),
  stamp: z.strictObject({text, cue}).optional(), // kesimpulan besar di bawah carta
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

const cutouts = z.strictObject({
  ...base,
  type: z.literal('cutouts'),
  tigaD,
  title: z.string().optional(),
  items: z.array(z.strictObject({icon: z.enum(['gambar', 'video', 'tugasan']), label: text, cue})).min(1).max(3),
});

const network = z.strictObject({
  ...base,
  type: z.literal('network'),
  tigaD,
  title: text,
  actor: text, // label siluet neutral
  count: z.number().int().min(2).max(12), // bangunan yang muncul satu demi satu
  countLabel: text,
  cue, // bila bangunan mula muncul
  map: map.pick({camera: true, highlight: true, markers: true, glob: true}).extend({untilCue: z.string().min(1)}).optional(), // pembuka peta sebelum rajah
});

const contrast = z.strictObject({
  ...base,
  type: z.literal('contrast'),
  tigaD,
  title: text,
  items: z.array(z.strictObject({name: text, text, targets: z.number().int().min(1).max(60), speed: z.number().positive(), cue})).length(2),
  footnote: z.string().default('Rajah konsep. Bukan data sebenar.'),
});

const level = z.strictObject({
  ...base,
  type: z.literal('level'),
  title: text,
  from: text,
  to: text,
  date: text,
  cue,
  card: z.strictObject({heading: text, text, cue}).optional(),
});

const split = z.strictObject({
  ...base,
  type: z.literal('split'),
  tigaD,
  left: z.strictObject({label: text, screen: text, cue}),
  right: z.strictObject({label: text, records: z.array(text).min(1).max(3), cue}),
  message: z.tuple([text, text]), // dipaparkan sebagai A ≠ B
  messageCue: cue,
  statement: z.strictObject({text, attribution: text, cue}).optional(),
});

const checklist = z.strictObject({
  ...base,
  type: z.literal('checklist'),
  title: text,
  items: z.array(z.strictObject({text, date: z.string().optional(), done: z.boolean()})).min(1).max(6),
  asOf: text,
});

const calendar = z.strictObject({
  ...base,
  type: z.literal('calendar'),
  title: text,
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  marks: z.array(z.strictObject({from: z.number().int().min(1).max(31), to: z.number().int().min(1).max(31), label: text, cue})).min(1).max(4),
});

const people = z.strictObject({
  ...base,
  type: z.literal('people'),
  tigaD,
  title: text,
  sign: text, // papan tanda kaunter
  image: text.optional(), // gambar sebenar menggantikan ilustrasi
});

const safety = z.strictObject({
  ...base,
  type: z.literal('safety'),
  tigaD,
  title: text,
  tips: z.array(z.strictObject({text, cue})).min(1).max(4),
});

const closing = z.strictObject({
  ...base,
  type: z.literal('closing'),
  title: text,
  handle: text,
  disclosure: text,
  sources: z.array(text).max(8).optional(), // kosong = dikumpul automatik
});

export const sceneSchema = z.discriminatedUnion('type', [hook, tv, headlines, map, number, bars, timeline, compare, diagram, photo, kinetic, cutouts, network, contrast, level, split, checklist, calendar, people, safety, closing]);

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
