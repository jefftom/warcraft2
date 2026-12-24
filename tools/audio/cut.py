"""Cuts the recorded audio pack into the files the game loads.

The voices, effects and music were made with ElevenLabs and joined into one
long file ("pack"). This script trims every voice line and effect, evens out
their loudness, and writes

  assets/audio/voice_<speaker>.mp3   all lines of one speaker, back to back
  assets/audio/effects.mp3           all effects, back to back
  assets/audio/music_<track>.mp3     one file per music track
  src/audio-manifest.js              where each line and effect starts and ends

Usage (needs ffmpeg and numpy):

  python tools/audio/cut.py path/to/pack.mp3 [path/to/recordings]

The optional folder holds the later recordings (the sea, the heroes and the
campaign), one file each; story.py describes them. The pack itself is not in the repository (27 MB). To change a line, record it
again, put it in a new pack and update the times below.

  python tools/audio/cut.py --story path/to/recordings

cuts only the campaign's recordings that are in that folder, and leaves the rest
of the manifest as it is (a file named after a line, such as story/h2_2.mp3, holds just that one); --units does the same for the voices of units, given
the folder that holds their files. With --lands it is winter.mp3 and wastes.mp3, the quiet
sound of the surroundings in those seasons. With --animals it is one file for each animal
with several calls in it; story.py says where they are. With --music it is one file for each
new track (elf.mp3).

  python tools/audio/cut.py --effects path/to/pack.mp3 path/to/recordings

cuts only the short effects, all of them, from the pack and from the folder's fx/.
"""

import json
import os
import subprocess
import sys

import numpy as np

import story

RATE = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'audio')

# speaker -> category -> [(start, end, text)], in seconds in the pack.
VOICES = {
    'human_peasant': {
        'select': [(0.12, 0.88, 'Morning, boss!'), (2.56, 3.46, 'What needs building?'), (4.76, 6.46, 'Hands are clean. Mostly.'), (7.60, 8.06, 'You called?')],
        'ack': [(9.18, 9.88, 'On my way!'), (11.06, 11.66, 'Right you are!'), (12.80, 13.60, "I'll see to it."), (14.68, 16.22, 'Click, clack, coming through!')],
        'attack': [(17.30, 19.74, 'Me? Fight? Oh dear.'), (20.88, 22.38, "I'll hit it with my shovel!"), (23.42, 24.66, 'For my turnips!')],
        'annoyed': [(25.86, 28.28, "Oi! Stop poking, I'm plastic!"), (29.36, 31.76, "I've lost my hat. It just popped off."), (32.86, 34.76, "My hands don't even bend, you know.")],
        'done': [(35.96, 37.80, 'All built! Mind the studs.')],
        'ready': [(38.98, 40.54, 'New lad, reporting in!')],
    },
    'human_footman': {
        'select': [(44.86, 45.54, "Shield's up."), (47.42, 48.56, 'Standing by, commander.'), (50.00, 50.64, "What's the order?"), (52.08, 52.98, "Sword's sharp.")],
        'ack': [(54.30, 54.94, 'Marching!'), (56.28, 56.96, 'Moving out.'), (58.36, 59.02, 'On the double.'), (60.32, 60.92, 'Understood.')],
        'attack': [(62.28, 63.28, 'Break their line!'), (64.58, 65.76, 'To pieces with them!'), (67.08, 68.02, 'For the kingdom!')],
        'annoyed': [(69.28, 70.90, 'Poke the enemy, not me.'), (72.48, 74.96, "I've been standing like this since the box was opened."), (76.26, 78.90, "My knees don't bend. Nobody warned me.")],
        'ready': [(80.32, 82.34, 'Shield in hand, ready to march.')],
    },
    'human_archer': {
        'select': [(86.60, 87.40, 'Eyes open.'), (88.94, 90.48, 'I see everything from here.'), (91.92, 94.00, 'Need something far away to fall over?'), (95.20, 96.06, "String's taut.")],
        'ack': [(97.24, 98.26, 'Light on my feet.'), (99.32, 100.04, 'Already there!'), (101.20, 102.42, 'Quick and quiet.'), (103.50, 103.88, 'Going!')],
        'attack': [(105.10, 106.30, 'Nock and loose!'), (107.26, 108.36, 'Straight through the stud!'), (109.22, 110.48, "They won't hear it coming.")],
        'annoyed': [(111.58, 114.00, "Click me again and I'll miss on purpose."), (114.86, 116.58, 'Are you lost, or just bored?'), (117.60, 120.58, 'I had forty arrows this morning. Check under the sofa.')],
        'ready': [(121.48, 123.32, 'Bow strung. Point me at something.')],
    },
    'human_knight': {
        'select': [(127.74, 128.68, 'Do be brief.'), (129.64, 131.14, 'My steed is impatient.'), (132.34, 133.92, 'At your service, naturally.'), (134.78, 135.68, 'Yes, yes?')],
        'ack': [(136.48, 137.96, 'Onward, noble steed!'), (138.70, 139.72, 'With panache.'), (140.46, 141.14, 'We ride.'), (141.86, 142.84, 'Try to keep up.')],
        'attack': [(143.48, 144.22, 'Have at them!'), (144.80, 146.90, 'Charge! And mind the paintwork!'), (147.62, 149.92, 'I shall be insufferable about this victory.')],
        'annoyed': [(150.62, 152.06, 'Unhand my plume!'), (152.82, 154.60, 'One does not poke a knight.'), (155.10, 158.92, "The horse is moulded to me. We've made peace with it.")],
        'ready': [(159.70, 162.12, 'A knight has arrived. You may applaud.')],
    },
    'orc_peasant': {
        'select': [(166.44, 167.48, 'Huh? What?'), (169.22, 169.92, 'Me listening!'), (171.16, 172.08, 'Boss want something?'), (172.94, 173.56, 'Is it lunch?')],
        'ack': [(174.50, 175.60, 'Okay, okay!'), (176.52, 177.22, 'Me do it!'), (178.00, 178.82, 'Go go go!'), (180.34, 181.88, 'Fine, me carry.')],
        'attack': [(182.76, 183.72, 'Me bonk it!'), (184.58, 185.54, 'Bite the ankles!'), (186.38, 187.90, 'Small but spiky!')],
        'annoyed': [(188.84, 190.68, 'Ow! That my good arm!'), (191.54, 192.82, 'Me not a button!'), (194.60, 196.76, 'Poke again, me bite finger.')],
        'done': [(197.56, 199.74, 'Built it! Only three bits left over.')],
        'ready': [(200.60, 202.44, 'Fresh from box! What me do?')],
    },
    'orc_footman': {
        'select': [(208.06, 209.18, 'Grunt hear you.'), (210.50, 211.74, 'Hrrm. Speak.'), (213.70, 215.04, 'Axe is hungry.'), (216.14, 217.12, 'What we smash?')],
        'ack': [(218.16, 219.08, 'Grunt go.'), (220.20, 221.30, 'Stomp, stomp.'), (222.30, 223.76, 'Good. Walking.'), (224.74, 225.54, 'It is done.')],
        'attack': [(226.66, 227.92, 'Smash to bricks!'), (228.86, 229.74, 'Crush them!'), (231.72, 232.86, 'For the clan!')],
        'annoyed': [(233.96, 235.16, 'Finger go away.'), (236.28, 241.72, 'Grunt count to three. One... two... what come after two?'), (242.90, 245.64, 'Skull on belt was last one who poke.')],
        'ready': [(247.70, 249.78, 'Grunt is here. Where is fight?')],
    },
    'orc_archer': {
        'select': [(254.06, 256.20, 'Got axes. Got plenty.'), (257.94, 259.00, 'Who wants one?'), (260.00, 261.04, 'Yes?'), (262.26, 263.56, "Throwing arm's warm.")],
        'ack': [(265.12, 266.28, 'Running, running!'), (267.00, 268.10, 'On it.'), (269.16, 269.86, 'Quick feet!'), (270.82, 272.30, 'Over there? Easy.')],
        'attack': [(273.22, 273.80, 'Catch!'), (274.70, 276.38, 'Heads up! Heads off!'), (277.30, 278.68, 'Spinny spinny chop!')],
        'annoyed': [(279.64, 281.94, "Next one's got your name on it."), (282.90, 284.50, "Stop it, I'm juggling!"), (285.40, 288.08, 'I throw axes for a living. Think about it.')],
        'ready': [(289.04, 290.88, "Axes packed! Who's first?")],
    },
    'orc_knight': {
        'select': [(295.24, 297.04, 'The wolf smells you.'), (298.68, 299.70, 'We hunger.'), (301.16, 302.26, 'Name the prey.'), (305.04, 306.72, 'Speak. He bites.')],
        'ack': [(307.96, 309.00, 'Run, beast!'), (310.10, 311.34, 'The hunt moves.'), (312.46, 313.28, 'On the wind.'), (314.60, 315.18, 'Swift.')],
        'attack': [(316.34, 317.46, 'Tear them apart!'), (318.58, 319.98, 'Blood and bricks!'), (321.22, 322.32, 'Ride them down!')],
        'annoyed': [(323.48, 325.10, 'Do not pet the wolf.'), (326.04, 327.66, 'He thinks you are a chew toy.'), (328.70, 332.44, 'The wolf chose me. I had no say.')],
        'ready': [(333.56, 334.94, 'The pack grows.')],
    },
    'human_herald': {
        'townAttacked': [(339.30, 340.74, 'Our town is under attack!')],
        'troopsAttacked': [(342.38, 343.90, 'Our troops are under attack!')],
        'built': [(345.30, 346.62, 'Construction complete.')],
        'researched': [(348.00, 349.10, 'Research complete.')],
        'needGold': [(350.50, 351.76, 'We need more gold.')],
        'needWood': [(352.98, 354.10, 'We need more lumber.')],
        'needFood': [(355.30, 356.64, 'We need more farms.')],
        'mineEmpty': [(357.96, 359.76, 'Our gold mine has run dry.')],
        'victory': [(361.08, 362.66, 'Victory is ours!')],
        'defeat': [(364.04, 365.28, 'We have been defeated.')],
        'wave': [(366.62, 368.00, 'A new wave approaches!')],
        'start': [(369.16, 370.98, 'The kingdom awaits your orders.')],
    },
    'orc_herald': {
        'townAttacked': [(375.24, 376.60, 'They attack our camp!')],
        'troopsAttacked': [(378.24, 380.14, 'Our warriors are under attack!')],
        'built': [(381.48, 382.26, 'It is built.')],
        'researched': [(383.30, 385.14, 'The forge learns new tricks.')],
        'needGold': [(386.34, 387.44, 'Need more gold.')],
        'needWood': [(388.54, 389.56, 'Need more lumber.')],
        'needFood': [(390.70, 392.00, 'Need more hog pens.')],
        'mineEmpty': [(393.06, 394.36, 'The mine is empty.')],
        'victory': [(395.46, 397.60, 'Victory! Crush what is left!')],
        'defeat': [(398.70, 399.78, 'We are broken.')],
        'wave': [(400.78, 402.00, 'More enemies come!')],
        'start': [(403.06, 405.14, 'The clan waits, warlord.')],
    },
}

# effect -> (start of its four takes, 3 s apart; longest useful length; peak
# level; the takes worth keeping)
EFFECTS = {
    'chop': (410, 0.40, 0.55, (1, 2, 3, 4)),
    'collapse': (422, 2.40, 0.90, (1, 2, 4)),
    'hit': (434, 0.40, 0.50, (2, 3, 4)),
    'hitBuilding': (446, 0.45, 0.60, (2, 4)),
    'bow': (458, 0.45, 0.45, (1, 2, 4)),
    'axe': (470, 0.60, 0.50, (3, 4)),
    'cannon': (482, 1.40, 0.90, (2, 3, 4)),
    'death': (494, 0.80, 0.70, (1, 2, 4)),
    'build': (506, 0.40, 0.60, (1, 2, 3)),
    'treefall': (518, 1.70, 0.70, (1, 3, 4)),
    'gold': (530, 0.80, 0.40, (1, 2, 3)),
    'alert': (542, 1.90, 0.75, (3, 4)),
}

# track -> (start, length)
MUSIC = {
    'title': (584, 90),
    'human': (684, 150),
    'orc': (844, 150),
    'battle': (1004, 90),
    'victory': (1104, 9),
    'defeat': (1119, 9),
}
AMBIENCE = (554, 24)

GAP = np.zeros(int(0.12 * RATE), 'float32')


def decode(path, channels):
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'],
        check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, channels) if channels > 1 else np.frombuffer(raw, '<f4')


def encode(samples, path, rate, bitrate):
    channels = 1 if samples.ndim == 1 else samples.shape[1]
    peak = np.abs(samples).max()
    if peak > 0.98:
        samples = samples * (0.98 / peak)
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-',
         '-map_metadata', '-1', '-ar', str(rate), '-c:a', 'libmp3lame', '-b:a', bitrate, path],
        check=True, input=samples.astype('<f4').tobytes())


def envelope(x, ms=10):
    n = int(RATE * ms / 1000)
    return np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))


def fade(x, head=0.004, tail=0.02):
    x = x.copy()
    a, b = int(head * RATE), int(tail * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    return x


def voice_line(mono, start, end, lo, hi):
    """Widens the transcript's times to the actual start and end of the sound."""
    a, b = int(max(lo, start - 0.25) * RATE), int(min(hi, end + 0.45) * RATE)
    clip = mono[a:b]
    env = envelope(clip)
    level = env.max() * 0.03
    s, e = int(start * RATE) - a, int(end * RATE) - a
    quiet = int(0.06 * RATE)
    while s > 0 and env[max(0, s - quiet):s].max() > level:
        s -= quiet // 4
    while e < len(clip) and env[e:e + quiet].max() > level:
        e += quiet // 4
    s = max(0, s - int(0.03 * RATE))
    e = min(len(clip), e + int(0.05 * RATE))
    return fade(clip[s:e], 0.005, 0.04)


def loudness(x):
    env = envelope(x, 50)
    return np.sqrt((env[env > env.max() * 0.2] ** 2).mean())


def pack_sprite(clips):
    """[(key, samples)] -> joined samples and {key: [[start, duration], ...]}"""
    parts, table, t = [GAP], {}, len(GAP)
    for key, x in clips:
        table.setdefault(key, []).append([round(t / RATE, 3), round(len(x) / RATE, 3)])
        parts += [x, GAP]
        t += len(x) + len(GAP)
    return np.concatenate(parts), table


def speech(x):
    """Brings a line to the common loudness, softly limiting its peaks."""
    gain = min(0.16 / loudness(x), 0.95 / np.abs(x).max() * 1.6)
    return np.tanh(x * gain * 1.05) / 1.05


def effect(x, length, peak):
    env = envelope(x, 4)
    s = max(0, int(np.argmax(env > env.max() * 0.06)) - int(0.008 * RATE))
    e = np.where(env > env.max() * 0.015)[0][-1] + int(0.02 * RATE)
    x = x[s:min(e, s + int(length * RATE))]
    return fade(x * (peak / np.abs(x).max()), 0.002, 0.05)


def looped(x):
    k = RATE  # one-second crossfade makes the end run into the start
    ramp = np.linspace(0, 1, k)
    x = np.concatenate([x[-k:] * np.sqrt(1 - ramp) + x[:k] * np.sqrt(ramp), x[k:-k]])
    return (x * 0.05 / np.sqrt((x ** 2).mean())).astype('float32')


def track(x):
    env = envelope(x.mean(axis=1), 200)
    x = x[:np.where(env > env.max() * 0.02)[0][-1]]
    return np.tanh(x * (0.15 / np.sqrt((x ** 2).mean())))


def main(pack, folder=None):
    os.makedirs(OUT, exist_ok=True)
    stereo = decode(pack, 2)
    mono = stereo.mean(axis=1)
    old = read()
    manifest = {'voices': {}, 'effects': {}, 'music': {}, 'story': {}, 'lands': old['lands'], 'animals': old['animals']}

    # speaker -> [(recording, category -> lines)]
    sources = {speaker: [(mono, cats)] for speaker, cats in VOICES.items()}
    if folder:
        for speaker, cats in story.UNITS.items():
            file = f'{speaker}2' if speaker in VOICES else speaker
            sources.setdefault(speaker, []).append((decode(os.path.join(folder, 'units', f'{file}.mp3'), 1), cats))

    for speaker, parts in sources.items():
        cut_voice(speaker, parts, manifest)

    cut_effects(mono, folder, manifest)

    tracks = {name: stereo[int(a * RATE):int((a + n) * RATE)] for name, (a, n) in MUSIC.items()}
    if folder:
        tracks |= {name: decode(os.path.join(folder, 'music', f'{name}.mp3'), 2) for name in story.MUSIC}
    for name, x in tracks.items():
        cut_music(name, x, manifest)

    if folder:
        cut_story(folder, manifest)
    write(manifest)


def cut_effects(mono, folder, manifest):
    clips = []
    for name, (first, length, peak, takes) in EFFECTS.items():
        for take in takes:
            a = int((first + 3 * (take - 1)) * RATE)
            clips.append((name, effect(mono[a:a + int(2.9 * RATE)], length, peak)))
    a, n = AMBIENCE
    clips.append(('meadow', looped(mono[a * RATE + 4410:(a + n) * RATE - 4410])))
    if folder:
        for name, (length, peak, takes) in story.EFFECTS.items():
            for take in takes:
                clips.append((name, effect(decode(os.path.join(folder, 'fx', f'{name}_{take}.mp3'), 1), length, peak)))
        for name, file in story.AMBIENCE.items():
            clips.append((name, looped(decode(os.path.join(folder, 'fx', f'{file}.mp3'), 1)[4410:-4410])))
    x, table = pack_sprite(clips)
    encode(x, os.path.join(OUT, 'effects.mp3'), 44100, '96k')
    manifest['effects'] = table
    print(f'effects: {len(clips)} clips, {len(x) / RATE:.1f} s')


def cut_music(name, x, manifest):
    x = track(x)
    encode(x, os.path.join(OUT, f'music_{name}.mp3'), 44100, '96k')
    manifest['music'][name] = round(len(x) / RATE, 2)
    print(f'music {name}: {len(x) / RATE:.1f} s')


def cut_voice(speaker, parts, manifest):
    clips, text = [], {}
    for source, cats in parts:
        spans = sorted((s, e) for lines in cats.values() for s, e, _ in lines)
        for cat, lines in cats.items():
            for start, end, words in lines:
                i = spans.index((start, end))
                lo = spans[i - 1][1] + 0.1 if i else 0
                hi = spans[i + 1][0] - 0.1 if i + 1 < len(spans) else end + 1
                clips.append((cat, speech(voice_line(source, start, end, lo, hi))))
                text.setdefault(cat, []).append(words)
    x, table = pack_sprite(clips)
    encode(x, os.path.join(OUT, f'voice_{speaker}.mp3'), 32000, '64k')
    manifest['voices'][speaker] = {c: [[*span, text[c][i]] for i, span in enumerate(v)] for c, v in table.items()}
    print(f'{speaker}: {len(clips)} lines, {len(x) / RATE:.1f} s')


def cut_story(folder, manifest, all_speakers=True):
    os.makedirs(os.path.join(OUT, 'story'), exist_ok=True)

    def keep(name, words, source, start, end):
        x = speech(fade(source[int(max(0, start - 0.06) * RATE):int((end + 0.1) * RATE)], 0.005, 0.05))
        encode(x, os.path.join(OUT, 'story', f'{name}.mp3'), 24000, '48k')
        manifest['story'][name] = round(len(x) / RATE, 2)
        print(f'  {name:10} {len(words) / (end - start):5.1f} letters/s')

    for who, lines in story.script().items():
        file = os.path.join(folder, 'story', f'{who}.mp3')
        if all_speakers or os.path.exists(file):
            source = decode(file, 1)
            for (name, words), (start, end) in zip(lines, story.split(who, source, len(lines), RATE)):
                keep(name, words, source, start, end)
        # A line that was recorded again by itself replaces the one from its speaker's file.
        for name, words in lines:
            file = os.path.join(folder, 'story', f'{name}.mp3')
            if os.path.exists(file):
                source = decode(file, 1)
                env = envelope(source)
                loud = np.where(env > env.max() * 0.03)[0]
                keep(name, words, source, loud[0] / RATE, loud[-1] / RATE)


def read():
    code = "import('./src/audio-manifest.js').then((m) => console.log(JSON.stringify(m.AUDIO)))"
    return json.loads(subprocess.run(['node', '-e', code], cwd=ROOT, check=True, capture_output=True, text=True).stdout, parse_int=float)


def add_story(folder):
    """Only the story recordings that are in the folder; everything else stays as it is."""
    manifest = read()
    cut_story(folder, manifest, all_speakers=False)
    write(manifest)


def add_units(folder):
    """Only the unit voices that are in the folder, one file per speaker."""
    manifest = read()
    for speaker, cats in story.UNITS.items():
        file = os.path.join(folder, f'{speaker}.mp3')
        if speaker not in VOICES and os.path.exists(file):
            cut_voice(speaker, [(decode(file, 1), cats)], manifest)
    write(manifest)


def add_lands(folder):
    """The quiet sound of a season's land, one looping file each: winter.mp3, wastes.mp3."""
    manifest = read()
    for name in story.LANDS:
        x = looped(decode(os.path.join(folder, f'{name}.mp3'), 1)[2205:-2205])
        # A little of the other end on both sides: decoders are not exact about where a file starts.
        k = RATE // 4
        encode(np.concatenate([x[-k:], x, x[:k]]), os.path.join(OUT, f'land_{name}.mp3'), 32000, '64k')
        manifest.setdefault('lands', {})[name] = [k / RATE, round(len(x) / RATE, 3)]
    write(manifest)


def add_effects(pack, folder):
    manifest = read()
    cut_effects(decode(pack, 1), folder, manifest)
    write(manifest)


def add_music(folder):
    manifest = read()
    for name in story.MUSIC:
        file = os.path.join(folder, f'{name}.mp3')
        if os.path.exists(file):
            cut_music(name, decode(file, 2), manifest)
    write(manifest)


def add_animals(folder):
    """The calls of the animals, all in one small file."""
    manifest = read()
    clips = []
    for name, (peak, calls) in story.ANIMALS.items():
        for file, start, end in calls:
            x = decode(os.path.join(folder, f'{file}.mp3'), 1)
            clips.append((name, effect(x[int(start * RATE):int(end * RATE)], 2, peak)))
    x, table = pack_sprite(clips)
    encode(x, os.path.join(OUT, 'animals.mp3'), 44100, '96k')
    manifest['animals'] = table
    write(manifest)


def write(manifest):
    rows = json.dumps(manifest, ensure_ascii=False, indent=2)
    with open(os.path.join(ROOT, 'src', 'audio-manifest.js'), 'w') as f:
        f.write('// Written by tools/audio/cut.py. Times are seconds into each file:\n'
                '// voices.<speaker>.<category> = [start, duration, words], effects.<name> and animals.<name> = [start, duration].\n'
                '// lands.<season> = [start, duration] of the part that repeats, music.<track> and story.<line> are the lengths of whole files.\n\n'
                f'export const AUDIO = {compact(rows)};\n')


def compact(text):
    """Keeps each [start, duration, ...] entry on one line."""
    import re
    return re.sub(r'\[\s+(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+("(?:[^"\\]|\\.)*"))?\s+\]',
                  lambda m: '[' + ', '.join(g for g in m.groups() if g) + ']', text)


if __name__ == '__main__':
    if sys.argv[1] == '--story':
        add_story(sys.argv[2])
    elif sys.argv[1] == '--units':
        add_units(sys.argv[2])
    elif sys.argv[1] == '--lands':
        add_lands(sys.argv[2])
    elif sys.argv[1] == '--animals':
        add_animals(sys.argv[2])
    elif sys.argv[1] == '--effects':
        add_effects(*sys.argv[2:4])
    elif sys.argv[1] == '--music':
        add_music(sys.argv[2])
    else:
        main(*sys.argv[1:3])
