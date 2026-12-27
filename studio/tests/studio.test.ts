import assert from 'node:assert/strict';
import test from 'node:test';
import {chunkWords, cuesFromNarration, parseRich, phraseFrame} from '../src/captions.ts';
import {resolveSeconds, toSlots} from '../src/timing.ts';
import {checkProject, loadAndCheck, projectIds} from '../scripts/lib.ts';

const scenes = [{id: 'a', seconds: 20}, {id: 'b', seconds: 30}, {id: 'c', seconds: 20}];
const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);

test('tempoh boleh ditetapkan 60 hingga 120 saat', () => {
  for (const d of [60, 75, 90, 120]) near(sum(resolveSeconds({kind: 'penuh', scenes}, {}, d)), d);
  near(sum(resolveSeconds({kind: 'penuh', scenes}, {})), 70);
});
test('tempoh di luar julat ditolak', () => {
  for (const d of [30, 59, 121, 300]) assert.throws(() => resolveSeconds({kind: 'penuh', scenes}, {}, d), /luar julat/);
  assert.throws(() => resolveSeconds({kind: 'demo', scenes}), /demo/);
});
test('suara babak tidak dipotong walaupun tempoh dipendekkan', () => {
  const r = resolveSeconds({kind: 'penuh', scenes}, {sceneVoice: [undefined, 35, undefined]}, 60);
  near(sum(r), 60);
  assert.ok(r[1]! >= 35.4 - 0.01);
  assert.throws(() => resolveSeconds({kind: 'penuh', scenes}, {sceneVoice: [30, 30, 30]}, 60), /perlukan/);
});
test('video mengikut satu rakaman penuh', () => {
  near(sum(resolveSeconds({kind: 'penuh', scenes}, {voiceover: 84})), 85);
  assert.throws(() => resolveSeconds({kind: 'penuh', scenes}, {voiceover: 84}, 60), /lebih panjang/);
});
test('peralihan automatik tidak berulang', () => {
  const s = Array.from({length: 12}, (_, i) => (i === 5 ? {transition: 'zum' as const} : {}));
  const t = toSlots(s.map(() => 5), s).map((x) => x.transition);
  t.slice(1).forEach((x, i) => assert.notEqual(x, t[i]));
});
test('sari kata: penekanan, nombor perpuluhan dan had panjang', () => {
  assert.deepEqual(parseRich('Hanya *2.7 km*, sahaja'), [
    {text: 'Hanya', strong: false}, {text: '2.7', strong: true}, {text: 'km,', strong: true}, {text: 'sahaja', strong: false},
  ]);
  const long = 'Kapal tangki merentas Lautan Hindi kemudian melalui Selat Melaka sebelum tiba di pelabuhan Asia Timur, siang dan malam. Hanya 2.7 kilometer.';
  const chunks = chunkWords(parseRich(long));
  const joined = chunks.map((c) => c.map((w) => w.text).join(' '));
  assert.equal(joined.join(' '), long);
  joined.forEach((c) => assert.ok(c.length <= 52, c));
});
test('sari kata tidak bertindih dan kekal dalam babak', () => {
  const slots = toSlots([5, 5], [{}, {}]);
  const cues = cuesFromNarration([{narration: 'Satu dua tiga. Empat lima enam.'}, {narration: 'Tujuh.'}], slots);
  cues.forEach((c, i) => {
    assert.ok(c.to > c.from);
    if (i) assert.ok(c.from >= cues[i - 1]!.to);
  });
  assert.ok(cues.at(-1)!.to <= 300);
});

test('isyarat animasi mengikut perkataan, termasuk apabila rakaman lebih panjang', () => {
  const scenes = [{narration: 'Maklumat peribadi sekitar *68,000 individu* berjaya diakses.'}];
  const quick = phraseFrame(cuesFromNarration(scenes, toSlots([4], [{}])), '68,000')!;
  const slow = phraseFrame(cuesFromNarration(scenes, toSlots([9], [{}]), [{lead: 0.25, seconds: 8}]), '68,000')!;
  assert.ok(quick > 30 && quick < 70, String(quick));
  assert.ok(slow > quick * 1.8, String(slow));
  assert.equal(phraseFrame(cuesFromNarration(scenes, toSlots([4], [{}])), 'tiada'), undefined);
});
test('isyarat yang tidak disebut ditolak', async () => {
  assert.match(await check({id: 'a', type: 'cutouts', seconds: 3, narration: 'Buat gambar', items: [{icon: 'video', label: 'V', cue: 'buat video'}]}), /tiada dalam narasi/);
});

const closing = {id: 'z', type: 'closing', seconds: 3, title: 'Tamat', handle: 'X', disclosure: 'Y'};
const check = async (scene: object, extra = {}) => (await checkProject('ujian', {title: 'U', kind: 'demo', scenes: [scene, closing], ...extra})).errors.join('\n');
test('angka tanpa sumber dan tajuk tanpa pautan ditolak', async () => {
  assert.match(await check({id: 'a', type: 'hook', seconds: 3, lines: ['Naik 40%']}), /tiada "source"/);
  assert.match(await check({id: 'a', type: 'headlines', seconds: 3, items: [{headline: 'Rekaan', publication: 'Akhbar', date: '2026-01-01'}]}), /url/);
  assert.match(await check({id: 'a', type: 'headlines', seconds: 3, items: [{headline: 'Tajuk', publication: 'A', date: '2026-01-01', url: 'https://a.my', highlight: 'lain'}]}), /petikan tepat/);
});
test('imej tanpa lesen atau fail hilang ditolak', async () => {
  const photo = {id: 'a', type: 'photo', seconds: 3, image: 'x', camera: [{at: 0, x: 0.5, y: 0.5, zoom: 1}], source: {label: 'S'}};
  assert.match(await check(photo), /aset "x" tiada/);
  assert.match(await check(photo, {assets: {x: {file: 'gambar/x.jpg', credit: 'A'}}}), /licence/);
  assert.match(await check(photo, {assets: {x: {file: 'gambar/tiada.jpg', credit: 'A', licence: 'B'}}}), /tidak dijumpai/);
});
test('semua projek dalam repo sah', async () => {
  for (const id of projectIds()) assert.deepEqual((await loadAndCheck(id)).errors, [], id);
});
test('klip TV tanpa rekod kredit dan kebenaran ditolak', async () => {
  const raw = JSON.parse(JSON.stringify((await loadAndCheck('ai-bank')).project));
  raw.scenes[0].items[0].clip = 'klip-tiada';
  assert.match((await checkProject('x', raw)).errors.join(), /klip-tiada/);
});

test('sari kata bermasa mengikut rakaman babak', () => {
  const captions = [{from: 0, to: 1, text: 'Satu dua'}, {from: 1.5, to: 3, text: 'tiga.'}];
  const cues = cuesFromNarration([{narration: 'Satu dua tiga.', captions}], toSlots([4], [{}]), [{lead: 0.2, seconds: 3}]);
  assert.deepEqual(cues.map((c) => [c.from, c.to]), [[6, 36], [51, 96]]);
});
