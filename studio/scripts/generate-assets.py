"""Jana kesan bunyi asal dan tekstur kertas (tiada bahan pihak ketiga). Perlu numpy + pillow.
Hanya perlu dijalankan semula jika mahu mengubahnya: python3 scripts/generate-assets.py"""
import wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SR = 44100
rng = np.random.default_rng(7)
OUT = "public/assets"


def save(name, x, peak=0.8):
    x = x / np.abs(x).max() * peak
    n = 200
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    with wave.open(f"{OUT}/sfx/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def band(n, lo, hi):
    f = np.fft.rfft(rng.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    f *= np.exp(-((np.log(np.maximum(fr, 1)) - np.log(np.sqrt(lo * hi))) ** 2) / (2 * (np.log(hi / lo) / 2.5) ** 2))
    return np.fft.irfft(f, n)


def t(sec):
    return np.linspace(0, 1, int(SR * sec), endpoint=False)


u = t(0.5)
save("kertas", (band(len(u), 900, 5000) * (1 - u) + band(len(u), 300, 1500) * u) * np.sin(np.pi * u) ** 1.6)
u = t(0.28)
save("ketuk", np.sin(2 * np.pi * (70 * u * 0.28 + 6 * (1 - np.exp(-u * 18)))) * np.exp(-u * 9) + band(len(u), 500, 3000) * np.exp(-u * 60) * 2)
u = t(0.6)
save("pen", band(len(u), 2500, 8000) * (0.35 + 0.65 * np.abs(np.sin(2 * np.pi * 5 * u))) * np.sin(np.pi * u) ** 0.5)

W, H = 1080, 1920
img = np.full((H, W), 244.0)
for r, amp in [(0.6, 1.6), (2.5, 1.4), (14, 1.2), (60, 1.8)]:
    n = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r))).astype(float)
    img += (n - n.mean()) / max(n.std(), 1e-6) * amp
im = Image.fromarray(np.clip(img, 0, 255).astype("uint8"))
d = ImageDraw.Draw(im)
for _ in range(420):
    x, y, a, l = rng.integers(0, W), rng.integers(0, H), rng.random() * 6.28, rng.integers(8, 34)
    d.line([x, y, x + np.cos(a) * l, y + np.sin(a) * l], fill=int(rng.choice([224, 230, 252])), width=1)
im.filter(ImageFilter.GaussianBlur(0.5)).save(f"{OUT}/tekstur/kertas.jpg", quality=82)
