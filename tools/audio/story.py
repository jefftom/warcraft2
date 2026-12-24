"""The recordings for the sea, the heroes and the campaign.

cut.py calls this when it is given a second argument, a folder with one file
per speaker, effect take and music track:

    units/<speaker>.mp3      the lines of UNITS, at the times listed there
    story/<speaker>.mp3      the lines of src/campaign/story.js said by that
                             speaker, in order, with a long pause in between;
                             the ones of "Loose Pieces" are in loose_<speaker>;
                             narrator_h, narrator_o and narrator_l hold the
                             briefings and the ending of each story
    story/<line>.mp3         a single line that was recorded again by itself
    fx/<effect>_<take>.mp3   one take each
    music/<track>.mp3

Campaign lines become files of their own in assets/audio/story/, named after
the line, so a mission loads only what it needs.
"""
import json
import os
import subprocess

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# speaker -> category -> [(start, end, words)]; heralds add to the ones in cut.py
UNITS = {
    'human_champion': {
        'select': [
            (0.00, 0.72, 'Thorne here.'),
            (2.84, 4.19, 'The shore holds.'),
            (6.00, 7.15, 'Speak plainly.'),
            (8.52, 9.76, "Yes? I'm listening."),
        ],
        'ack': [
            (10.80, 12.32, 'Shields up, moving.'),
            (13.32, 13.88, 'With me!'),
            (14.88, 15.73, 'At once.'),
            (16.64, 17.99, 'Good. We march.'),
        ],
        'attack': [
            (18.88, 20.09, 'For the Shore Guard!'),
            (21.24, 23.36, 'Hold the line, then break theirs!'),
            (24.32, 25.14, 'No further!'),
        ],
        'annoyed': [
            (26.24, 28.48, 'I have a wall to run, you know.'),
            (29.20, 34.32, 'My cape is one solid piece. It does not flow. Ask anyone.'),
            (35.39, 38.80, 'Eleven quiet years. I miss them.'),
        ],
        'cast': [(38.96, 41.68, 'Stand fast! Not one step back!')],
    },
    'human_captain': {
        'select': [
            (0.16, 1.52, "Aye, that's me."),
            (2.80, 3.62, "What's the job?"),
            (4.80, 7.32, 'Is it legal? Never mind.'),
            (8.75, 9.54, "Captain's listening."),
        ],
        'ack': [
            (10.48, 11.60, "Tide's with us!"),
            (12.24, 13.30, 'On my way, love.'),
            (14.16, 15.16, 'Easy as tea.'),
            (16.16, 17.24, 'Hoist and go!'),
        ],
        'attack': [
            (18.08, 19.60, "Let's make some noise!"),
            (20.48, 21.56, 'Nothing personal!'),
            (22.48, 23.87, 'Mind your eyebrows!'),
        ],
        'annoyed': [
            (24.64, 26.98, "If it's about the lace, I know nothing."),
            (28.68, 31.76, "I've been marooned on better islands than this."),
            (31.84, 34.80, 'Careful. Some of my pockets are ticking.'),
        ],
        'cast': [(35.04, 37.52, 'Fire in the hole! Everybody duck!')],
    },
    'orc_champion': {
        'select': [
            (0.24, 1.55, 'Splitoak listens.'),
            (3.20, 4.72, 'What is broken now?'),
            (6.00, 7.78, 'Speak. The hogs are hungry.'),
            (8.84, 9.59, "Chief's here."),
        ],
        'ack': [
            (10.60, 11.23, 'We move.'),
            (11.84, 13.24, 'Clans, with me!'),
            (14.00, 15.78, 'Good ground. We take it.'),
            (17.20, 17.78, 'Hrm. Fine.'),
        ],
        'attack': [
            (18.64, 20.10, 'For the drowned hills!'),
            (21.05, 21.64, 'Split them!'),
            (22.48, 24.36, 'You picked the wrong grandmother!'),
        ],
        'annoyed': [
            (25.28, 29.47, 'I chop firewood with this axe. Do not make me un-retire it.'),
            (30.38, 31.87, 'Do I look like I have knees?'),
            (33.12, 35.14, 'Poke the sea. It deserves it.'),
        ],
        'cast': [(36.40, 38.88, 'Clans! Louder than the sea!')],
    },
    'orc_captain': {
        'select': [
            (0.08, 3.24, 'Hm? Is it going to rain? It is now.'),
            (4.40, 7.60, 'Old Mog hears you. So does that cloud.'),
            (8.72, 10.08, 'Yes, yes, what?'),
            (11.32, 13.48, 'My elbow says storm.'),
        ],
        'ack': [
            (14.48, 16.36, 'Walking, walking.'),
            (16.95, 18.72, 'The wind goes there too.'),
            (19.75, 21.88, "Coming! Don't rush the weather."),
            (23.04, 24.72, 'Oh, very well.'),
        ],
        'attack': [
            (25.57, 27.12, 'Down comes the sky!'),
            (27.88, 29.36, 'Thunder has your name!'),
            (29.76, 31.68, 'Say hello to my cloud!'),
        ],
        'annoyed': [
            (32.08, 34.16, "Stop that, or I'll hail on you."),
            (34.64, 38.25, 'Seventy years of weather, and nobody brings a hat.'),
            (38.32, 42.68, 'The static in this plastic is terrible. Very useful, though.'),
        ],
        'cast': [(42.88, 45.60, 'Come down, you lazy cloud! Now!')],
    },
    'human_sailor': {
        'select': [
            (0.08, 1.28, 'All hands ready!'),
            (2.72, 4.52, 'She floats. Mostly.'),
            (5.80, 6.76, 'Where to, skipper?'),
            (8.08, 9.31, 'Decks are swabbed.'),
        ],
        'ack': [
            (10.32, 11.08, 'Aye aye!'),
            (12.32, 13.40, 'Setting sail!'),
            (14.48, 15.72, "Wind's behind us!"),
            (16.80, 17.62, 'Full ahead!'),
        ],
        'attack': [(18.72, 19.94, 'Run out the guns!'), (21.02, 22.26, "Give 'em a broadside!"), (23.28, 24.32, 'Sink the lot!')],
        'annoyed': [
            (25.76, 28.10, "Don't rock the boat. No, really."),
            (29.12, 31.55, "There's no plug in this hull. We checked twice."),
            (33.32, 36.80, 'I get seasick, me. Nobody asked.'),
        ],
        'ready': [(37.04, 38.56, 'Fresh out of dry dock!')],
    },
    'orc_sailor': {
        'select': [
            (0.16, 2.20, 'Raft floats. Is good.'),
            (3.76, 4.60, 'Where we row?'),
            (6.59, 7.72, 'Smell that tar.'),
            (9.04, 10.04, 'Drum is ready.'),
        ],
        'ack': [
            (11.44, 12.84, 'Row! Row!'),
            (14.35, 15.08, 'Pull, you lot!'),
            (16.56, 17.60, 'Over the wet bit.'),
            (19.04, 22.12, "Boom, boom, boom. That's rowing."),
        ],
        'attack': [
            (23.60, 24.36, 'Ram them!'),
            (25.84, 27.64, 'Set their sails on fire!'),
            (29.12, 30.52, 'Feed them to the fish!'),
        ],
        'annoyed': [
            (32.08, 34.36, 'Water is just floor that gave up.'),
            (35.84, 38.84, 'Who drew the face on the boat? Is good face.'),
            (40.32, 42.96, 'Raft goes in circles if you poke one side.'),
        ],
        'ready': [(44.48, 46.88, 'New boat! Nobody fell off yet!')],
    },
    'human_catapult': {
        'select': [
            (0.00, 1.92, 'Loaded and cranky.'),
            (3.52, 5.60, 'Big rock, short fuse.'),
            (6.72, 8.16, 'Need a hole in something?'),
            (9.04, 10.16, "Arm's wound."),
        ],
        'ack': [
            (11.24, 12.56, 'Wheels turning!'),
            (13.28, 14.42, 'Mind your toes!'),
            (15.60, 17.76, 'Slow and heavy, coming up.'),
            (18.76, 19.52, 'Pushing!'),
        ],
        'attack': [
            (20.48, 21.47, 'Let fly!'),
            (22.44, 23.94, 'Here comes the heavy post!'),
            (24.84, 26.99, 'Duck! No, not you lot!'),
        ],
        'annoyed': [
            (27.92, 30.00, 'Stand in the spoon. Go on.'),
            (31.14, 32.88, 'Every rock is hand picked.'),
            (33.80, 36.19, "It's all in the elbow, and I haven't got one."),
        ],
        'ready': [(37.32, 39.52, "Catapult's built. Where's the wall?")],
    },
    'human_flyer': {
        'select': [
            (0.16, 1.04, 'Wings up!'),
            (2.69, 4.28, 'I can see your house from here.'),
            (5.04, 6.52, "The view's lovely."),
            (7.52, 8.36, 'Feathers ready.'),
        ],
        'ack': [
            (9.04, 10.34, 'Catching the breeze!'),
            (11.04, 12.50, 'Up and over!'),
            (13.41, 14.36, 'Swooping!'),
            (15.12, 16.34, 'No traffic up here.'),
        ],
        'attack': [(17.04, 17.96, 'Diving!'), (18.64, 19.78, 'Talons out!'), (20.32, 21.32, 'From above!')],
        'annoyed': [
            (22.16, 25.72, 'Look down? Never. Worst part of the job.'),
            (26.08, 29.40, "He eats forty fish a day. I eat what's left."),
            (30.42, 33.85, 'Strictly speaking, neither of us bends at the waist.'),
        ],
        'ready': [(33.92, 36.56, "Eagle's saddled. Hold onto your hat.")],
    },
    'human_scout': {
        'select': [
            (0.16, 1.92, 'Spyglass at the ready!'),
            (3.12, 4.76, 'Oh, look! A sheep!'),
            (5.95, 6.76, 'Hello, down there!'),
            (7.92, 10.02, 'Is it windy, or is it me?'),
        ],
        'ack': [
            (11.04, 12.04, 'Drifting that way!'),
            (12.80, 13.83, 'Wind permitting.'),
            (14.64, 15.62, 'Casting off!'),
            (16.40, 18.16, 'Gently, gently.'),
        ],
        'attack': [
            (19.16, 21.24, 'With what? I have a spyglass!'),
            (22.40, 23.72, 'I could wave at them.'),
            (24.70, 26.60, "I'll stare at them. Firmly."),
        ],
        'annoyed': [
            (28.00, 29.32, "Please don't poke the balloon."),
            (30.40, 33.86, 'My whole job is looking down. I hate looking down.'),
            (34.88, 37.80, "The basket came with a picnic. It's gone now."),
        ],
        'ready': [(38.80, 41.92, "Balloon's up! Is that rope supposed to do that?")],
    },
    'orc_scout': {
        'select': [
            (0.14, 1.60, 'Me is bird!'),
            (3.28, 5.08, 'Everybody so tiny!'),
            (6.40, 8.52, 'What? Wind is loud!'),
            (9.68, 10.76, 'Kite likes you.'),
        ],
        'ack': [
            (11.68, 12.52, 'Whee!'),
            (13.52, 14.92, 'Wind, go that way!'),
            (15.92, 17.73, 'Leaning! Leaning!'),
            (18.60, 19.56, 'Flap, flap!'),
        ],
        'attack': [
            (20.72, 22.36, 'Me drop a boot on them!'),
            (23.52, 25.24, 'Me make scary shadow!'),
            (26.53, 28.20, 'Me spit! From high!'),
        ],
        'annoyed': [
            (29.36, 31.16, 'Somebody holds the string, yes?'),
            (32.32, 34.00, 'Nobody told me how to land.'),
            (35.12, 38.52, 'Both hands busy. Nose itchy. Very bad.'),
        ],
        'ready': [(39.68, 42.32, 'Kite is sewn! Throw me off something!')],
    },
    'orc_catapult': {
        'select': [
            (0.16, 1.52, 'Rock is ready.'),
            (3.12, 4.00, 'What we flatten?'),
            (5.47, 7.12, 'Big spoon, big boom.'),
            (8.28, 9.36, "Who's got the next rock?"),
        ],
        'ack': [
            (10.51, 10.98, 'Roll it!'),
            (12.26, 13.04, 'Heave!'),
            (14.16, 15.55, 'Wheels go squeak.'),
            (16.56, 17.46, 'Out the way!'),
        ],
        'attack': [(18.56, 19.48, 'Throw the rock!'), (20.56, 21.28, 'Knock knock!'), (22.32, 23.32, 'Make it flat!')],
        'annoyed': [
            (24.48, 27.04, 'Rock came from your garden. Sorry.'),
            (28.08, 31.07, 'We tried throwing Grubb once. Great distance.'),
            (31.90, 34.07, 'Poke the spoon, lose the finger.'),
        ],
        'ready': [(35.03, 37.44, "Lobber's done! It throws rocks!")],
    },
    'orc_flyer': {
        'select': [
            (0.08, 1.72, 'The drake listens.'),
            (2.88, 5.60, 'Warm up here. Very warm.'),
            (6.72, 7.88, 'What shall we toast?'),
            (9.16, 10.66, 'Smoke and wings.'),
        ],
        'ack': [
            (11.44, 12.64, 'On hot air.'),
            (13.64, 14.66, 'We glide.'),
            (15.44, 16.10, 'Higher.'),
            (16.80, 18.59, 'The sky makes room.'),
        ],
        'attack': [(19.44, 20.16, 'Burn!'), (20.88, 21.72, 'Toast them!'), (22.40, 24.04, 'Melt their little studs!')],
        'annoyed': [
            (24.99, 28.20, 'Do not poke the drake. He is a fire hazard.'),
            (29.32, 31.60, 'He hiccups, and we lose a tent.'),
            (32.61, 35.88, 'Plastic and fire. Nobody thought this through.'),
        ],
        'ready': [(36.80, 39.44, 'A drake is hatched. Move the hay.')],
    },
    'human_caster': {
        'select': [
            (0.10, 1.06, "Lamp's lit!"),
            (2.34, 3.56, 'Mind the glass, please.'),
            (4.80, 5.84, "Where's it dark?"),
            (7.02, 9.00, 'Oil, wick, good cheer.'),
        ],
        'ack': [
            (10.04, 11.16, 'Lighting the way!'),
            (12.20, 13.00, 'Off I trot.'),
            (14.06, 16.14, 'Steady flame, steady feet.'),
            (17.10, 18.12, 'Right behind you.'),
        ],
        'attack': [(19.14, 20.36, 'Feel the glow!'), (21.30, 22.76, 'Quack, if you please!'), (23.70, 25.12, 'Lights on, everybody!')],
        'annoyed': [
            (26.12, 28.72, 'I can see you, you know. I have a lamp.'),
            (29.64, 34.04, "The flame isn't real. It's see-through orange. Don't tell the others."),
            (35.10, 37.40, "I've mended worse. With glue."),
        ],
        'ready': [(38.42, 41.40, "Lamp filled, sleeves rolled. Who's hurt?")],
    },
    'orc_caster': {
        'select': [
            (0.14, 1.88, "The mud's warm, dearie."),
            (3.36, 4.70, "Something's bubbling."),
            (5.74, 8.40, "What'll it be? Hex or soup?"),
            (9.36, 10.84, "The frogs said you'd come."),
        ],
        'ack': [
            (11.78, 13.40, 'Squelch, squelch.'),
            (14.36, 15.72, 'On my way, sweetling.'),
            (16.66, 17.72, 'Hobbling over.'),
            (18.66, 20.16, 'The bog goes with me.'),
        ],
        'attack': [(22.34, 23.96, 'Into the pot with you!'), (24.94, 26.70, 'Wakey wakey, old bones!'), (27.58, 29.68, 'Up to the knees, all of you!')],
        'annoyed': [
            (30.54, 32.56, "Poke me again, and you're soup."),
            (33.50, 36.44, "There's a frog under this hat. He's not happy."),
            (37.62, 41.24, 'My nose and my face are one piece. Took them four tries.'),
        ],
        'ready': [(42.86, 46.50, "Fresh from the bog! Don't mind the smell.")],
    },
    'human_barrow': {
        'select': [
            (0.24, 1.64, 'Nobody sneeze.'),
            (2.62, 4.92, 'Y-yes? Not so loud!'),
            (5.66, 8.16, "It's perfectly safe. I'm told."),
            (8.99, 10.87, 'Standing very still, sir.'),
        ],
        'ack': [
            (11.70, 12.95, 'Gently does it.'),
            (13.55, 14.59, 'Mind the bumps!'),
            (15.25, 17.10, 'No running. No running!'),
            (17.79, 19.46, 'Everybody step back, please.'),
        ],
        'attack': [(20.14, 22.43, 'The fuse is lit! Why is it lit?'), (23.03, 25.00, 'Stand clear! Me too!'), (25.60, 27.44, 'Oh dear, oh dear, oh dear!')],
        'annoyed': [
            (27.98, 30.20, 'Do not poke the man with the barrel!'),
            (30.90, 34.44, 'I asked for the bakery. They gave me this.'),
            (35.10, 38.70, "The label says keep away from fire. That's all it says."),
        ],
        'ready': [(39.38, 41.45, "Powder's here! Nobody clap.")],
    },
    'orc_barrow': {
        'select': [
            (0.08, 2.00, "Keg's full. Head's empty."),
            (3.20, 5.07, 'Something need flattening?'),
            (6.12, 8.69, "Named the keg. It's called Keg."),
            (9.65, 10.85, 'Ready to roll!'),
        ],
        'ack': [
            (11.80, 13.37, 'Rolling, rolling!'),
            (14.30, 15.38, 'Out the way!'),
            (16.36, 18.04, "Downhill's the best bit!"),
            (18.98, 20.20, 'Keg goes first.'),
        ],
        'attack': [(20.70, 23.35, 'Big noise coming!'), (24.30, 25.82, 'Special delivery!'), (26.78, 27.85, 'Catch this!')],
        'annoyed': [
            (28.40, 31.70, "Don't shake it. All right, shake it!"),
            (32.65, 35.42, "What's the string for? Nobody tells me."),
            (36.37, 39.95, 'The last one with this job? Went far. Very far.'),
        ],
        'ready': [(40.85, 44.20, 'Got a keg! Got a match! Got a plan? No.')],
    },
    'human_herald': {
        'needOil': [(0.00, 1.32, 'We need more oil.')],
        'rigEmpty': [(3.20, 5.31, 'Our oil platform has run dry.')],
        'flood': [(6.45, 7.84, 'The sea is rising!')],
    },
    'orc_herald': {
        'needOil': [(0.00, 1.20, 'Need more oil.')],
        'rigEmpty': [(2.80, 4.48, 'The tar rig is dry.')],
        'flood': [(5.73, 7.12, 'The water comes!')],
    },
}

# effect -> (longest useful length, peak level, the takes worth keeping)
EFFECTS = {
    'catapult': (1.25, 0.70, (1, 2, 3, 4)),
    'fire': (0.95, 0.60, (1, 2, 3, 4)),
    'shot': (0.75, 0.60, (1, 2, 3, 4)),
    'storm': (2.45, 0.90, (1, 2, 3)),
    'splash': (1.15, 0.60, (1, 2, 3, 4)),
    'sink': (2.50, 0.80, (1, 2, 3)),
    'board': (0.65, 0.50, (1, 2, 3)),
    'guard': (1.55, 0.70, (1, 2)),
    'warcry': (1.95, 0.85, (1, 2)),
    'powder': (1.95, 0.95, (1, 2, 3)),
    'bell': (5.00, 0.85, (1,)),
    'flood': (3.45, 0.90, (1,)),
    'mend': (1.00, 0.50, (1, 2, 3)),
    'duck': (1.20, 0.65, (1, 2, 3, 4)),
    'lightfall': (1.95, 0.85, (1, 2)),
    'frenzy': (1.00, 0.60, (1, 2)),
    'bones': (1.45, 0.70, (1, 2)),
    'mire': (1.90, 0.65, (1, 2)),
    'spark': (0.45, 0.35, (1, 2, 3)),
    'keg': (2.60, 0.98, (1, 2, 3)),
    'torpedo': (1.20, 0.60, (1, 2, 3)),
}
# Campaign speakers who pause longer inside a line than between two of them.
SPLITS = {
    'wren': [(0.1, 5.4), (6.4, 9.6), (10.6, 20.9), (21.9, 28.0), (29.0, 33.4), (34.3, 40.4), (40.4, 44.3), (44.4, 51.2)],
    'mog': [(0.0, 7.0), (7.9, 13.4), (14.5, 26.1), (27.3, 29.5), (30.3, 36.3), (37.2, 43.9)],
}

AMBIENCE = {'sea': 'sea_1'}
LANDS = ('winter', 'wastes')
MUSIC = ('sea', 'story')


def script():
    """speaker file -> [(line, words)] from the campaign's own script."""
    code = ("import('./src/campaign/story.js').then((m) => console.log(JSON.stringify("
            "{ lines: m.LINES, campaigns: m.CAMPAIGNS })))")
    data = json.loads(subprocess.run(['node', '-e', code], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
    out = {}
    for name, (who, words) in data['lines'].items():
        out.setdefault(f'loose_{who}' if name.startswith('l') else who, []).append((name, words))
    for campaign, file in (('human', 'narrator_h'), ('orc', 'narrator_o'), ('loose', 'narrator_l')):
        c = data['campaigns'][campaign]
        out[file] = [(f"{m['id']}_brief", m['brief']) for m in c['missions']] + [(f'{campaign}_end', c['end'])]
    return out


# animal -> (peak, [(recording, start, end) of each call, in seconds])
ANIMALS = {
    'sheep': (0.4, [('sheep', 0.5, 1.7), ('lamb', 1.1, 2.36), ('lamb', 2.38, 3.3)]),
    'penguin': (0.35, [('penguin', 0.1, 0.7), ('penguin', 0.95, 1.6), ('penguin', 1.95, 2.65), ('penguin', 3.0, 3.7), ('penguin', 4.15, 4.8)]),
    'boar': (0.55, [('boar', 0.05, 1.3), ('boar', 2.65, 3.2), ('boar', 3.35, 3.9), ('boar', 3.95, 4.8)]),
}


def pauses(x, rate):
    """[(start, end)] of every silence inside the recording, in seconds."""
    n = int(0.02 * rate)
    env = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))[::rate // 100]
    quiet = env < np.percentile(env, 90) * 0.04
    out, start = [], None
    for i, q in enumerate(quiet):
        if q and start is None:
            start = i
        elif not q and start is not None:
            if start > 5 and i - start > 25:
                out.append((start / 100, i / 100))
            start = None
    return out


def split(who, x, count, rate):
    """[(start, end)] of each line: cut at the longest pauses, unless listed."""
    if who in SPLITS:
        return SPLITS[who]
    longest = sorted(pauses(x, rate), key=lambda p: p[0] - p[1])[:count - 1]
    cuts = sorted(longest)
    return list(zip([0] + [c[1] for c in cuts], [c[0] for c in cuts] + [len(x) / rate]))
