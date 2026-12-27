// Jana public/assets/geo daripada Natural Earth (domain awam) melalui pakej world-atlas.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {feature} from 'topojson-client';
import {geoBounds} from 'd3-geo';
const require = createRequire(import.meta.url);
const read = (f) => JSON.parse(fs.readFileSync(require.resolve(`world-atlas/${f}`), 'utf8'));
fs.copyFileSync(require.resolve('world-atlas/countries-50m.json'), 'public/assets/geo/dunia-50m.json');

const t = read('countries-10m.json');
const box = [92, -9, 121, 15];
const round = (p) => p.map((n) => Math.round(n * 1000) / 1000);
const features = [];
for (const f of feature(t, t.objects.countries).features) {
  const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.coordinates ?? [];
  const keep = polys.filter((p) => {
    const [[w, s], [e, n]] = geoBounds({type: 'Polygon', coordinates: p});
    return w < box[2] && e > box[0] && s < box[3] && n > box[1] && e - w < 60;
  });
  if (keep.length) features.push({type: 'Feature', id: f.id, properties: {}, geometry: {type: 'MultiPolygon', coordinates: keep.map((p) => p.map((r) => r.map(round)))}});
}
fs.writeFileSync('public/assets/geo/asia-tenggara-10m.json', JSON.stringify({type: 'FeatureCollection', features}));
