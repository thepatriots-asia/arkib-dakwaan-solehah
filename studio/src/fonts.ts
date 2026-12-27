import {loadFont} from '@remotion/fonts';
import b400 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-400-normal.woff2';
import b600 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-600-normal.woff2';
import b800 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2';
import n600 from '@fontsource/newsreader/files/newsreader-latin-600-normal.woff2';
import n500i from '@fontsource/newsreader/files/newsreader-latin-500-italic.woff2';
import k700 from '@fontsource/kalam/files/kalam-latin-700-normal.woff2';
import {F} from './theme';

// Fon dibundel bersama projek (lesen OFL): tiada muat turun semasa render.
export const fontsReady = Promise.all([
  loadFont({family: F.display, url: b400, weight: '400'}),
  loadFont({family: F.display, url: b600, weight: '600'}),
  loadFont({family: F.display, url: b800, weight: '800'}),
  loadFont({family: F.news, url: n600, weight: '600'}),
  loadFont({family: F.news, url: n500i, weight: '500', style: 'italic'}),
  loadFont({family: F.hand, url: k700, weight: '700'}),
]);
