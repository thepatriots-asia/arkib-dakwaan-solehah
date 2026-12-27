import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {ALL_FORMATS, FilePathSource, Input} from 'mediabunny';
import {loadAndCheck, readingScript, ROOT} from './lib.ts';

// npm run render -- <projek> [--durasi 60..120] [--kualiti draf|penuh] [--bingkai 30,90] [--panduan]
const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {durasi: {type: 'string'}, kualiti: {type: 'string', default: 'penuh'}, bingkai: {type: 'string'}, panduan: {type: 'boolean', default: false}},
});
const id = positionals[0] ?? 'demo';
const fail = (m: string): never => {
  console.error(`\nRALAT: ${m}`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Render gagal\n\n${m}\n`);
  process.exit(1);
};
const durasi = values.durasi ? Number(values.durasi) : undefined;
if (durasi !== undefined && !(durasi > 0)) fail(`Durasi "${values.durasi}" bukan nombor.`);
if (!['draf', 'penuh'].includes(values.kualiti)) fail('--kualiti mesti "draf" atau "penuh".');

const report = await loadAndCheck(id, durasi);
report.warnings.forEach((w) => console.log(`amaran: ${w}`));
if (report.errors.length) fail(report.errors.map((e) => `- ${e}`).join('\n'));

const out = path.join(ROOT, 'out');
fs.mkdirSync(out, {recursive: true});
const browserExecutable = process.env.REMOTION_BROWSER ?? null;
if (!browserExecutable) await ensureBrowser();
console.log('Membina projek…');
const serveUrl = await bundle({entryPoint: path.join(ROOT, 'src/index.ts'), publicDir: path.join(ROOT, 'public')});
// WebGL perisian: berfungsi tanpa GPU, termasuk di GitHub Actions.
const chromiumOptions = {gl: 'swangle'} as const;
const inputProps = {projectId: id, durationOverride: durasi, guides: values.panduan};
const composition = await selectComposition({serveUrl, id, inputProps, browserExecutable, chromiumOptions});

if (values.bingkai) {
  await Promise.all(
    values.bingkai.split(',').map((f) => renderStill({serveUrl, composition, inputProps, browserExecutable, chromiumOptions, frame: Math.min(Number(f), composition.durationInFrames - 1), output: path.join(out, `${id}-${f.padStart(4, '0')}.jpg`), imageFormat: 'jpeg', scale: 0.5})),
  );
  process.exit(0);
}

const draft = values.kualiti === 'draf';
const name = `${id}${durasi ? `-${durasi}s` : ''}${draft ? '-draf' : ''}`;
const file = path.join(out, `${name}.mp4`);
const started = Date.now();
let shown = -1;
await renderMedia({
  serveUrl, composition, inputProps, browserExecutable, chromiumOptions,
  codec: 'h264', pixelFormat: 'yuv420p', colorSpace: 'bt709',
  crf: draft ? 26 : 18, x264Preset: draft ? 'veryfast' : 'medium',
  scale: draft ? 0.5 : 1,
  imageFormat: 'jpeg', jpegQuality: draft ? 80 : 94,
  audioCodec: 'aac', audioBitrate: '192k', enforceAudioTrack: true,
  concurrency: '100%', outputLocation: file,
  onProgress: ({progress}) => {
    const p = Math.floor(progress * 10) * 10;
    if (p > shown) console.log(`Render ${(shown = p)}%`);
  },
});
await renderStill({serveUrl, composition, inputProps, browserExecutable, chromiumOptions, frame: Math.min(50, composition.durationInFrames - 1), output: path.join(out, `${name}-muka-depan.jpg`), imageFormat: 'jpeg', jpegQuality: 92});

// Sahkan fail siap, bukan sekadar percaya render berjaya.
const input = new Input({source: new FilePathSource(file), formats: ALL_FORMATS});
const video = await input.getPrimaryVideoTrack();
const audio = await input.getPrimaryAudioTrack();
const seconds = await video!.computeDuration();
const expected = composition.durationInFrames / composition.fps;
const k = draft ? 0.5 : 1;
if (!audio) fail('MP4 tiada trek audio.');
if (Math.abs(seconds - expected) > 0.1) fail(`Tempoh MP4 ${seconds.toFixed(2)}s, sepatutnya ${expected.toFixed(2)}s.`);
if (video!.displayWidth !== composition.width * k || video!.displayHeight !== composition.height * k) fail(`Saiz MP4 ${video!.displayWidth}×${video!.displayHeight} tidak betul.`);
const line = `${video!.displayWidth}×${video!.displayHeight}, ${composition.fps} FPS, ${seconds.toFixed(1)}s, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB (render ${Math.round((Date.now() - started) / 1000)}s)`;
console.log(`Siap: ${path.relative(ROOT, file)}: ${line}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `name=${name}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const warn = report.warnings.length ? `\n**Amaran**\n\n${report.warnings.map((w) => `- ${w}`).join('\n')}\n` : '';
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ${report.project!.title}\n\n${line}\n\nMuat turun **${name}.mp4** di bahagian **Artifacts**.\n${warn}\n<details><summary>Skrip bacaan untuk rakaman suara</summary>\n\n${readingScript(report)}\n</details>\n`);
}
process.exit(0);
