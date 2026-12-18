"""Adds the quiet soundtrack: a warm pad, soft clicks on every press, and a light tone with each note.

python tools/product-tour/sound.py <silent.mp4> <out.mp4>   (reads <silent.mp4>.cues.json)
"""
import json, subprocess, sys, wave
import imageio_ffmpeg
import numpy as np

SR = 48000
src, out = sys.argv[1:3]
info = json.load(open(src + '.cues.json'))
n = int(info['seconds'] * SR)
mix = np.zeros((n, 2))
rng = np.random.default_rng(4)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    sig = sig[: max(0, n - i)]
    mix[i:i + len(sig), 0] += sig * gain * (1 - max(0, pan))
    mix[i:i + len(sig), 1] += sig * gain * (1 + min(0, pan))

def smooth(x, hzcut):
    """A gentle low-pass, applied in the frequency domain."""
    f = np.fft.rfft(x)
    k = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(f / (1 + (k / hzcut) ** 4), len(x))

# The pad: four slow chords, each fading into the next.
chords = [[48, 55, 64, 67, 74], [45, 52, 60, 67, 71], [41, 48, 57, 64, 67], [43, 50, 59, 62, 69]]
length = 6.0
for i in range(int(info['seconds'] / length) + 1):
    d = length + 3
    t = np.arange(int(d * SR)) / SR
    env = np.clip(t / 2.6, 0, 1) ** 1.5 * np.clip((d - t) / 3, 0, 1) ** 1.5
    for j, m in enumerate(chords[i % 4]):
        for det, pan in ((-.06, -.5), (.06, .5)):
            f = hz(m + det)
            v = np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) + .25 * np.sin(4 * np.pi * f * t) + .08 * np.sin(6 * np.pi * f * t)
            put(smooth(v * env * (1 + .15 * np.sin(2 * np.pi * .17 * t + j)), 1400), i * length, .016, pan)

def tone(m, d, decay):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(4 * np.pi * hz(m) * t) * np.exp(-t * decay)) * np.exp(-t * decay) * np.clip(t / .006, 0, 1)

def click(body, bright):
    t = np.arange(int(.06 * SR)) / SR
    noise = smooth(rng.normal(size=len(t)), bright)
    return noise * np.exp(-t * 320) * .9 + np.sin(2 * np.pi * body * t) * np.exp(-t * 130) * .5

steps = 0
for c in info['cues']:
    k, at = c['kind'], c['t']
    if k == 'down':
        put(click(210, 5200), at, .34)
    elif k in ('up', 'drop'):
        put(click(290, 6500), at, .2)
        if k == 'drop':
            put(tone(60, .5, 12), at, .05)
    elif k == 'key':
        put(click(rng.uniform(330, 470), 7200), at + rng.uniform(0, .008), rng.uniform(.045, .075), rng.uniform(-.2, .2))
    elif k == 'note':
        for j, m in enumerate((76, 83)):
            put(tone(m, 1.2, 6), at + j * .07, .03, (-.25, .25)[j])
        steps += 1
    elif k == 'title':
        for j, m in enumerate((72, 79, 84, 88)):
            put(tone(m, 2.2, 2.6), at + .15 + j * .12, .026, (-.4, .4)[j % 2])

# A little room around everything, then fade the ends.
wet = np.zeros_like(mix)
for d, g in ((.031, .3), (.047, .26), (.083, .2), (.131, .15), (.211, .1), (.317, .07)):
    i = int(d * SR)
    wet[i:] += mix[:-i][:, ::-1] * g
mix += wet
t = np.arange(n) / SR
mix *= (np.clip(t / .8, 0, 1) * np.clip((info['seconds'] - t) / 1.8, 0, 1))[:, None]
mix = np.tanh(mix / np.abs(mix).max() * .9) * .6
wav = out + '.wav'
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', src, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)
import os; os.remove(wav)
