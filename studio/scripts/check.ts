import {loadAndCheck, projectIds, readingScript} from './lib.ts';

const args = process.argv.slice(2);
const script = args.includes('--skrip');
const wanted = args.filter((a) => !a.startsWith('--'));
let failed = false;
for (const id of wanted.length ? wanted : projectIds()) {
  const r = await loadAndCheck(id);
  const last = r.slots?.at(-1);
  console.log(`${r.errors.length ? 'GAGAL' : 'OK'}  ${id}${last ? `  ${((last.start + last.frames) / 30).toFixed(1)}s, ${r.slots!.length} babak` : ''}`);
  r.errors.forEach((e) => console.log(`  ralat: ${e}`));
  r.warnings.forEach((w) => console.log(`  amaran: ${w}`));
  if (r.errors.length) failed = true;
  else if (script) console.log(`\n${readingScript(r)}`);
}
if (failed) process.exit(1);
