import {Easing, interpolate} from 'remotion';

/** Identiti "Meja Arkib": kertas krim, dakwat marun, laut hijau gelap. */
export const C = {
  paper: '#F1E8D8',
  paperDeep: '#DFD0B6',
  clip: '#FBF7EE',
  ink: '#1C1512',
  inkSoft: '#5F5247',
  marun: '#9B1238',
  marunDeep: '#4A0A1D',
  sea: '#173B40',
  seaLine: '#2C5A5F',
  land: '#E6D9C0',
  mark: '#F4B295', // penyerlah aprikot
  mute: '#A39480',
};

export const F = {
  display: 'Bricolage',
  news: 'Newsreader',
  hand: 'Kalam',
};

/** Kawasan selamat: di luar butang dan kapsyen TikTok / Reels. */
export const SAFE = {left: 72, right: 130, top: 170, contentBottom: 1300, subtitleBottom: 1490, sourceY: 1512};
export const CONTENT_WIDTH = 1080 - SAFE.left - SAFE.right;

export const smooth = Easing.bezier(0.65, 0, 0.2, 1);
export const settle = Easing.bezier(0.16, 1, 0.3, 1);

/** Kemajuan 0→1 bermula pada `start` (bingkai) sepanjang `length` bingkai. */
export const ramp = (frame: number, start: number, length: number, easing: (n: number) => number = settle) =>
  interpolate(frame, [start, start + Math.max(1, length)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing});

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Nombor gaya Malaysia: 102,525 dan 23.2 */
export const formatNumber = (n: number, decimals = 0) =>
  n.toLocaleString('en-MY', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});

export const MONTHS = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return [d, MONTHS[m! - 1], y].filter(Boolean).join(' ');
};
