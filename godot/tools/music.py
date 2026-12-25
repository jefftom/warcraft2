"""Brings a new piece of music into the game: cuts it, gives it the loudness of the others and writes the MP3.

    python tools/music.py <recording.wav> <track> <beat> [<join>]

<track> is title, story, human, orc, elf, sea, battle, victory or defeat. In the game, the next round begins 2.5
seconds before the end of the file (FADE in view/Sounds.cs). <beat> is when the first beat of the recording is heard
and <join> the beat near its end where that first beat should fall, both in seconds; the end is cut, or silence
added, to make it so. Without <join>, for what plays only once, nothing is cut.

Needs numpy, scipy and av. Run `--import` afterwards.
"""
import os
import sys

import av
import numpy as np
from scipy.signal import lfilter, resample_poly

FADE = 2.5
LOUD = -14.5  # LUFS, like the other tracks
PEAK = -1.5   # dB, so that nothing clips once it is an MP3
RATE = 44100


def load(file):
    box = av.open(file)
    parts = av.AudioResampler('fltp', 'stereo', 48000)
    out = [g.to_ndarray() for f in box.decode(audio=0) for g in parts.resample(f)]
    out += [g.to_ndarray() for g in parts.resample(None)]
    return np.concatenate(out, 1).astype(np.float64)


def loudness(x):
    """Integrated loudness after BS.1770, for 48 kHz."""
    k = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x)
    k = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], k)
    sums = np.concatenate([[0], np.cumsum((k ** 2).sum(0))])
    at = np.arange(0, k.shape[1] - 19200 + 1, 4800)
    p = (sums[at + 19200] - sums[at]) / 19200
    level = lambda v: -0.691 + 10 * np.log10(v + 1e-12)
    p = p[level(p) > -70]
    return level(p[level(p) > level(p.mean()) - 10].mean())


def save(x, file):
    box = av.open(file, 'w', format='mp3')
    s = box.add_stream('libmp3lame', rate=RATE, layout='stereo')
    s.bit_rate = 192000
    f = av.AudioFrame.from_ndarray(x.astype(np.float32), format='fltp', layout='stereo')
    f.sample_rate = RATE
    for g in av.AudioResampler('s16p', 'stereo', RATE, frame_size=1152).resample(f) + [None]:
        for p in s.encode(g):
            box.mux(p)
    box.close()


def main(source, track, beat='0', join=None):
    x = load(source)
    if join is not None:
        n = int(round((float(join) - float(beat) + FADE) * 48000))
        x = np.pad(x, ((0, 0), (0, max(0, n - x.shape[1]))))[:, :n]
        x[:, -2400:] *= np.linspace(1, 0, 2400)
    was, top = loudness(x), 20 * np.log10(abs(x).max())
    gain = min(LOUD - was, PEAK - top)
    x = resample_poly(x * 10 ** (gain / 20), 147, 160, axis=1)
    file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'audio', f'music_{track}.mp3')
    save(x, file)
    y = load(file)
    print(f'{track}: {x.shape[1] / RATE:.2f} s, {was:.1f} LUFS and {gain:+.1f} dB; as MP3 {loudness(y):.1f} LUFS, '
          f'peak {20 * np.log10(abs(y).max()):.1f} dB, {os.path.getsize(file) / 2 ** 20:.1f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:])
