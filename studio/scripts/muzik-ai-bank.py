"""Skor asal untuk ai-bank, disintesis sepenuhnya di sini (tiada sampel luar).
Guna: python3 scripts/muzik-ai-bank.py keluar.wav babak.txt   (perlu numpy)
babak.txt: satu baris setiap babak, "id bingkai_mula bingkai_panjang".
Sekitar 96 BPM; tempo dilaras supaya bilangan bar tepat dengan panjang video."""
import sys, wave
import numpy as np

L_ = [l.split() for l in open(sys.argv[2])]
AT = {k: int(a) / 30 for k, a, _ in L_}
TOTAL = (int(L_[-1][1]) + int(L_[-1][2])) / 30
SR = 48000; BARS = round(TOTAL / 2.5); BAR = TOTAL / BARS; BEAT = BAR / 4
bar = lambda k: round(AT[k] / BAR)
N = int((BAR * BARS + .2) * SR)
rng = np.random.default_rng(7)
dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
t_ = lambda d: np.arange(int(d * SR)) / SR

def put(x, at, gain=1., pan=0., send=0.):
    i = int(at * SR)
    if i >= N: return
    x = x[:N - i]; st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * gain
    dry[i:i + len(x)] += st; wet[i:i + len(x)] += st * send

def filt(x, lo=0, hi=20000):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / hi) ** 4)
    if lo: X *= 1 - 1 / (1 + (f / lo) ** 4)
    return np.fft.irfft(X, len(x))

def pluck(m, d=.9, bright=5):
    t = t_(d); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (4 + 3.2 * k)) / k ** 1.3 for k in range(1, bright + 1))
    return x * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .05)

def keys(m, d=2.4):
    t = t_(d); f = hz(m)
    x = np.sin(2 * np.pi * f * t + 1.1 * np.exp(-t * 5) * np.sin(2 * np.pi * f * 2 * t)) * np.exp(-t * 1.7)
    return x * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .2)

def pad(ms, d, hi=1400, a=.5):
    t = t_(d + .8); x = np.zeros(len(t))
    for m in ms:
        for c in (-.06, .05):
            f = hz(m + c); ph = rng.random() * 6
            x += sum(np.sin(2 * np.pi * f * k * t + ph * k) / k for k in range(1, 9))
    return filt(x / len(ms) * np.clip(t / a, 0, 1) * np.clip((d + .8 - t) / .8, 0, 1), 0, hi)

def bass(m, d=.3):
    t = t_(d); f = hz(m)
    x = sum(np.sin(2 * np.pi * f * k * t) / k for k in (1, 2, 3, 4))
    return x * np.minimum(1, t / .005) * np.exp(-t * 6) * np.minimum(1, (d - t) / .03)

def kick():
    t = t_(.35); return np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 28)) / 2.8)) * np.exp(-t * 11)

def boom():
    t = t_(2.6); x = np.sin(2 * np.pi * (38 * t + 3 * (1 - np.exp(-t * 9)))) * np.exp(-t * 1.9)
    return x + filt(rng.normal(size=len(t)), 60, 500) * np.exp(-t * 7) * .8

def hat(d=.05):
    t = t_(d + .02); return filt(rng.normal(size=len(t)), 5500, 11000) * np.exp(-t / d * 4)

def clap():
    t = t_(.22); return filt(rng.normal(size=len(t)), 700, 2600) * np.exp(-t * 26)

def riser(d):
    t = t_(d); return filt(rng.normal(size=len(t)), 500, 5000) * (t / d) ** 3

Dm, Bb, Gm, A, F, C = [50, 57, 62, 65], [46, 58, 62, 65], [43, 55, 62, 70], [45, 57, 61, 64], [41, 57, 60, 65], [48, 55, 60, 64]
step = BEAT / 4
def groove(b, ch, lvl, arp=True):
    s = b * BAR; root = ch[0] if ch[0] < 48 else ch[0] - 12
    for k in range(8): put(bass(root), s + k * BEAT / 2, .3 if k % 2 == 0 else .2)
    for k in ((0, 2) if lvl < 2 else (0, 1, 2, 3)): put(kick(), s + k * BEAT, .55 if k % 2 == 0 else .35)
    if arp:
        seq = [ch[1], ch[2], ch[3], ch[2], ch[1] + 12, ch[3], ch[2], ch[3]]
        for k in range(8): put(pluck(seq[k] , .7, 4), s + k * BEAT / 2, .2 if k % 4 else .27, .45 if k % 2 else -.45, .35)
    if lvl >= 1:
        for k in range(16): put(hat(), s + k * step, (.1, .035, .07, .035)[k % 4], .25)
    if lvl >= 2:
        for k in (1, 3): put(clap(), s + k * BEAT, .16, 0, .5)

T = AT['seronok']
# pembuka TV: dengung dan detik jam
put(pad([38, 50, 57], T, 700, .2), 0, .34, 0, .3)
for k in range(int(T / BEAT * 2)): put(pluck(74 if k % 2 else 69, .25, 3), k * BEAT / 2, .1 + .008 * k, .5 if k % 2 else -.5, .4)
for x in (0, T * .62 / 3, T * 1.24 / 3): put(boom(), x, .6, 0, .3)
for k in range(int(T / BEAT)): put(bass(38), k * BEAT, .3)
put(riser(1.8), T - 1.8, .22, 0, .3)
# ceria
H = AT['hacker']; nb = max(1, round((H - T) / BAR))
for b, ch in enumerate([F, C, Dm, C][:nb]):
    s = T + b * BAR; hi = [ch[2], ch[3], ch[2] + 12, ch[3]]
    for k, n in ((0, 0), (1.5, 1), (2, 2), (3, 1), (3.5, 3)): put(pluck(hi[n] + 12, .5, 3), s + k * BEAT, .24, .3 - n * .2, .4)
    for k in (0, 1, 2, 3): put(bass(ch[0] - (12 if ch[0] > 45 else 0), .25), s + k * BEAT, .28)
    for k in range(8): put(hat(), s + k * BEAT / 2, .1 if k % 2 else .05, .25)
    for k in (1, 3): put(clap(), s + k * BEAT, .12, 0, .4)
# "Hacker pun": rentak terhenti
put(boom(), H, .85, 0, .4); put(pad([38, 45, 51], AT['korea'] - H, 600, .1), H, .3, 0, .4)
K, D, G, Z = bar('korea'), bar('dunia'), bar('bnm'), bar('beza')
# siasatan
prog = [Dm, Dm, Bb, A, Dm, Gm, Bb, A]
for b in range(K, G):
    ch = prog[(b - K) % 8]; lvl = 0 if b < bar('data') else 1 if b < D else 2
    groove(b, ch, lvl)
    put(pad(ch[1:], BAR, 900 if b < D else 1500), b * BAR, .1 if b < D else .15, 0, .4)
for x in (AT['data'], AT['dunia'], AT['tajuk']): put(boom(), x, .5, 0, .3)
for e in (AT['ecb'], AT['dunia']): put(riser(2), e - 2, .12, 0, .3)
# BNM: nipis
for b in range(G, Z):
    ch = A if b == Z - 1 else Gm
    put(pad(ch, BAR, 900), b * BAR, .18, 0, .4)
    for k in range(4): put(bass(ch[0] - (12 if ch[0] > 45 else 0)), b * BAR + k * BEAT, .24)
    for k in range(8): put(hat(), b * BAR + k * BEAT / 2, .05, .25)
# tenang dan berharap
hope = [F, C, Dm, Bb]
for b in range(Z, BARS - 3):
    ch = hope[(b - Z) % 4]; s = b * BAR
    put(pad(ch, BAR, 1100, .6), s, .15, 0, .5)
    for k, n in enumerate((1, 2, 3, 2)): put(keys(ch[n] + (12 if k == 2 else 0), 1.8), s + k * BEAT, .17, (-.3, .1, .35, 0)[k], .5)
    if b < bar('staf'):
        for k in (0, 2): put(kick(), s + k * BEAT, .3)
        for k in range(8): put(hat(), s + k * BEAT / 2, .05 if k % 2 else .025, .25)
    put(bass(ch[0] - (12 if ch[0] > 45 else 0), .55), s, .28)
# penutup di F
for b, ch in ((BARS - 3, Bb), (BARS - 2, C), (BARS - 1, F)):
    s = b * BAR; put(pad(ch, BAR, 1200, .4), s, .17, 0, .6)
    for k, n in enumerate((1, 2, 3)): put(keys(ch[n] + 12, 2.4), s + k * (.09 if b == BARS - 1 else BEAT), .18, (-.3, 0, .3)[k], .6)
    put(bass(ch[0] - (12 if ch[0] > 45 else 0), .9), s, .3)

# gema ringkas melalui konvolusi
t = t_(1.8); L = N + len(t)
for c in (0, 1):
    ir = filt(rng.normal(size=len(t)) * np.exp(-t * 3.6), 200, 4500); ir /= np.sqrt((ir ** 2).sum())
    dry[:, c] += .55 * np.fft.irfft(np.fft.rfft(wet[:, c], L) * np.fft.rfft(ir, L), L)[:N]
fade = int(1.2 * SR); dry[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
y = np.tanh(dry / np.abs(dry).max() * 2) / np.tanh(2) * .8
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
