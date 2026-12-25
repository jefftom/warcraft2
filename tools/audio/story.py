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
    'elf_peasant': {
        'select': [
            (0.16, 1.28, "Basket's ready!"),
            (2.73, 5.08, 'Shh, the berries are listening.'),
            (6.01, 7.25, 'What are we growing?'),
            (7.95, 10.03, 'Mushrooms or lumber?'),
        ],
        'ack': [
            (11.02, 11.96, 'Off I skip!'),
            (12.67, 14.35, 'Watering can in hand!'),
            (15.04, 16.13, 'Right away, petal.'),
            (16.82, 18.09, 'Mind the seedlings!'),
        ],
        'attack': [
            (18.79, 20.04, "I'll prune them!"),
            (20.79, 22.61, 'Get off my flower bed!'),
            (23.39, 26.57, "It's a very small hatchet, but it's angry!"),
        ],
        'annoyed': [
            (27.34, 29.02, "You're standing in the parsley."),
            (29.82, 32.35, "My ears click off. Don't try it."),
            (33.08, 36.41, 'That tickles. Everything tickles.'),
        ],
        'done': [(37.19, 39.30, 'All grown! Give it some water.')],
        'ready': [(40.04, 42.72, "Fresh as a daisy! Where's my basket?")],
    },
    'elf_footman': {
        'select': [
            (0.16, 0.98, 'Briars up.'),
            (2.42, 3.49, 'Thorns out.'),
            (4.66, 5.86, 'The hedge holds.'),
            (6.86, 7.83, 'Point me somewhere.'),
        ],
        'ack': [
            (8.91, 10.11, 'Quick and straight.'),
            (11.15, 12.39, 'Spears forward.'),
            (13.32, 14.87, 'As the briar grows.'),
            (15.86, 16.45, 'Moving.'),
        ],
        'attack': [(17.50, 18.83, 'Pointy end first!'), (19.86, 21.13, 'For the Evergreen!'), (22.02, 23.21, 'Mind the thorns!')],
        'annoyed': [
            (24.12, 26.89, 'Every rose has me standing in front of it.'),
            (27.77, 30.73, 'My spear is taller than you. Think about that.'),
            (31.61, 33.70, 'Stop rustling my leaves.'),
        ],
        'ready': [(34.29, 36.96, 'Briar Guard. Freshly sharpened.')],
    },
    'elf_archer': {
        'select': [
            (0.24, 1.12, 'I saw you coming.'),
            (2.06, 4.14, 'Three hundred paces. Easy.'),
            (5.09, 6.17, 'Wind from the west.'),
            (6.82, 8.31, 'Yes? Quietly.'),
        ],
        'ack': [
            (9.04, 10.39, 'Not a twig will snap.'),
            (11.21, 12.37, 'Long strides.'),
            (12.99, 13.71, 'Already gone.'),
            (14.43, 15.02, 'As you like.'),
        ],
        'attack': [
            (15.65, 17.38, 'Breathe in. Let go.'),
            (18.09, 19.46, "They'll never know who."),
            (20.10, 21.91, 'One arrow. One problem.'),
        ],
        'annoyed': [
            (22.45, 25.45, 'I can hit an acorn from here. You are bigger.'),
            (26.05, 29.45, 'The bow is taller than I am. Yes. Very funny.'),
            (30.00, 31.56, "You're breathing on my bowstring."),
        ],
        'ready': [(32.06, 35.04, 'Longbow strung. I only need to see it once.')],
    },
    'elf_knight': {
        'select': [
            (0.14, 1.79, 'He only steers when he wants to.'),
            (2.60, 3.65, 'Mind the antlers!'),
            (4.39, 5.32, "Saddle's warm!"),
            (6.12, 7.20, "Where's the fun, then?"),
        ],
        'ack': [
            (7.91, 8.39, 'Hup, hup!'),
            (9.20, 10.01, 'Over the hedge!'),
            (10.72, 11.89, 'Hold on to your ears!'),
            (12.50, 13.26, 'Race you there!'),
        ],
        'attack': [
            (13.90, 14.99, 'Antlers down!'),
            (15.55, 16.62, 'Straight through them!'),
            (17.21, 19.36, 'Here comes the forest!'),
        ],
        'annoyed': [
            (19.91, 22.07, 'Somebody hung a hat on him this morning.'),
            (22.76, 25.55, "He's not a reindeer. He's very sore about it."),
            (26.18, 28.86, "The antlers clip off. He's sore about that, too."),
        ],
        'ready': [(29.45, 32.48, 'One stag, one rider, no brakes!')],
    },
    'elf_catapult': {
        'select': [
            (0.16, 1.47, 'Big acorn, pet!'),
            (2.44, 3.76, "She's bent right back!"),
            (4.87, 5.79, 'Who wants a tree?'),
            (6.55, 7.25, "Cup's full!"),
        ],
        'ack': [
            (8.01, 9.18, 'Rolling along!'),
            (9.95, 10.96, 'Logs are turning!'),
            (11.74, 12.79, 'Mind your toes, pet!'),
            (13.54, 15.06, 'Slow and sappy!'),
        ],
        'attack': [(16.14, 17.41, 'Let her spring!'), (18.18, 19.18, "Nut's away!"), (19.95, 21.17, 'Plant that in your roof!')],
        'annoyed': [
            (22.09, 25.09, 'Squirrels follow us everywhere. Everywhere!'),
            (25.86, 28.22, "In a hundred years, that'll be a lovely oak."),
            (29.04, 31.70, "Don't sit in the cup, pet. We lost Basil that way."),
        ],
        'ready': [(32.67, 35.44, "Acorn Slinger's here! Duck when it creaks!")],
    },
    'elf_barrow': {
        'select': [
            (0.24, 1.53, 'Nobody breathe in.'),
            (3.10, 5.75, "It's quivering. Why is it quivering?"),
            (6.67, 8.06, "Arm's length, everybody!"),
            (8.82, 10.31, 'Yes? Whisper it.'),
        ],
        'ack': [
            (11.30, 13.04, 'Very, very smoothly.'),
            (14.00, 15.74, 'Was that a bump? Was that a bump?'),
            (16.54, 17.52, 'Holding my breath!'),
            (18.39, 19.41, 'Wheeling the thing.'),
        ],
        'attack': [
            (20.20, 22.14, "It's going! It's going!"),
            (22.75, 24.07, 'Cover your noses!'),
            (24.82, 27.59, "I picked it myself, and I'm sorry!"),
        ],
        'annoyed': [
            (28.25, 31.18, "Don't poke it! Poke me instead! Ow."),
            (32.08, 35.24, 'They asked if I like mushrooms. I said yes.'),
            (36.09, 38.49, 'If I sneeze, we all move house.'),
        ],
        'ready': [(39.33, 42.88, 'One puffball, extra ripe. Oh dear.')],
    },
    'elf_scout': {
        'select': [
            (0.16, 0.98, 'Make a wish!'),
            (2.23, 3.87, "Everything's so little!"),
            (4.96, 7.23, 'Floating! Still floating!'),
            (8.20, 9.49, 'Hello, treetops!'),
        ],
        'ack': [
            (10.35, 11.42, 'If the wind says so!'),
            (12.34, 13.32, 'Fluff away!'),
            (14.19, 16.14, 'Whee! But slowly!'),
            (17.09, 18.12, 'Drifting over!'),
        ],
        'attack': [
            (19.09, 20.29, 'I could tickle them!'),
            (21.10, 22.96, "Me? I'm a seed!"),
            (23.88, 25.63, "I'll land on them. Softly!"),
        ],
        'annoyed': [
            (26.65, 29.50, "Don't blow! Whatever you do, don't blow!"),
            (30.34, 33.07, 'Somebody made a wish on me. Very rude.'),
            (33.98, 36.16, 'What goes up comes down as a lawn.'),
        ],
        'ready': [(37.16, 39.76, 'Picked, puffed, and off I go!')],
    },
    'elf_flyer': {
        'select': [
            (0.08, 2.54, "Shh. She's resting her wings."),
            (3.72, 6.61, 'Soft wings, sharp arrows.'),
            (7.70, 8.70, 'We like lamps.'),
            (9.69, 10.60, 'Yes, little one?'),
        ],
        'ack': [
            (11.49, 12.56, 'Flutter, flutter.'),
            (13.66, 14.96, 'Towards the light.'),
            (16.12, 17.64, 'Quiet as dust.'),
            (18.45, 19.29, 'Up we go.'),
        ],
        'attack': [(19.82, 21.04, 'From the dark!'), (21.52, 22.64, 'Down, my lovely!'), (23.11, 24.36, 'They left a light on!')],
        'annoyed': [
            (24.88, 27.26, 'She ate my coat. I forgave her.'),
            (27.77, 30.98, "Not a butterfly. We don't say butterfly."),
            (31.53, 34.66, "Please dim that lantern, or we'll be here all night."),
        ],
        'ready': [(35.23, 38.08, "She's out of her cocoon. Mind the knitwear.")],
    },
    'elf_caster': {
        'select': [
            (0.08, 1.14, 'Any requests?'),
            (2.85, 4.70, "I'm in tune. Are you?"),
            (6.50, 7.88, 'The strings are warm.'),
            (9.35, 10.16, 'Hum it for me.'),
        ],
        'ack': [
            (11.51, 12.24, 'On the beat.'),
            (13.51, 15.01, 'Softly, softly.'),
            (16.73, 18.28, 'I know the way by heart.'),
            (19.50, 21.27, 'Walking in three-four time.'),
        ],
        'attack': [
            (22.70, 24.34, "This one's a lullaby."),
            (25.83, 27.55, 'Sleep well, darlings!'),
            (28.74, 30.84, 'And now, the loud bit!'),
        ],
        'annoyed': [
            (32.08, 35.68, "No, I don't know that one. Nobody knows that one."),
            (37.05, 39.95, 'One string is a rubber band. Guess which.'),
            (41.09, 43.56, 'Shh. You clapped between the verses.'),
        ],
        'ready': [(44.80, 47.52, "The harp's tuned. Let's have some quiet.")],
    },
    'elf_sailor': {
        'select': [
            (0.08, 1.50, "The leaf's afloat!"),
            (2.99, 4.57, "She's greener than she looks."),
            (5.79, 6.74, "Where's the current?"),
            (8.08, 9.81, 'Dry feet, happy crew.'),
        ],
        'ack': [
            (10.80, 12.26, 'Downstream we go!'),
            (13.21, 14.11, 'Pushing off!'),
            (14.93, 16.14, 'With the ripples!'),
            (17.06, 18.30, 'Catching a breeze!'),
        ],
        'attack': [
            (19.34, 21.27, 'Lanterns lit! Throw them!'),
            (22.37, 23.63, 'Swans first!'),
            (24.79, 26.11, 'Make some waves!'),
        ],
        'annoyed': [
            (27.31, 29.48, "It's a leaf. Of course it rocks."),
            (30.67, 32.91, "There's a frog in the bow. He outranks me."),
            (33.91, 36.75, "No, the swan doesn't talk. She judges."),
        ],
        'ready': [(37.71, 40.16, 'Fresh off the willow! Is that a leak?')],
    },
    'elf_champion': {
        'select': [
            (0.08, 1.83, 'The Evergreen listens.'),
            (2.62, 3.50, 'You may speak.'),
            (4.64, 7.58, 'I am older than this hill. Go on.'),
            (8.36, 9.05, 'Yes, dear?'),
        ],
        'ack': [
            (10.02, 11.46, 'As the root goes.'),
            (12.46, 15.11, 'I shall walk. The flowers will follow.'),
            (15.93, 16.53, 'Gladly.'),
            (17.26, 18.61, 'With grace, please.'),
        ],
        'attack': [
            (19.43, 21.18, 'The forest says no!'),
            (21.75, 23.33, 'Weeds, all of them!'),
            (24.04, 25.73, 'For root and blossom!'),
        ],
        'annoyed': [
            (26.55, 28.77, 'A queen is not a doorbell.'),
            (29.60, 34.08, 'The crown is real twigs. It itches. You will tell nobody.'),
            (34.91, 38.62, 'I have outlived four kingdoms and a great many fingers.'),
        ],
        'cast': [(39.38, 42.16, 'Bloom! All of you, bloom!')],
    },
    'elf_captain': {
        'select': [
            (0.20, 0.85, 'What.'),
            (2.71, 5.58, 'Nettle. Like the plant. Yes.'),
            (6.60, 7.41, 'Make it quick.'),
            (8.49, 10.05, 'I was counting arrows.'),
        ],
        'ack': [
            (11.05, 12.30, 'Fine.'),
            (13.32, 14.69, 'I was going there anyway.'),
            (15.60, 16.59, 'Try to keep up.'),
            (17.54, 20.60, "Don't follow me. All right, follow me."),
        ],
        'attack': [
            (21.59, 23.21, 'This is going to sting!'),
            (24.13, 25.14, 'Hold still!'),
            (26.00, 27.54, "Oh, now you've done it!"),
        ],
        'annoyed': [
            (28.50, 30.34, "I sting. It's in the name."),
            (31.43, 34.23, 'Forty-one arrows. One of them is yours.'),
            (35.10, 37.55, "There's a leaf in my hair. It lives there."),
        ],
        'cast': [(38.23, 40.56, "Heads down! It's raining needles!")],
    },
    'elf_herald': {
        'townAttacked': [(0.16, 1.66, 'Our grove is under attack!')],
        'troopsAttacked': [(3.00, 4.84, 'Our people are under attack!')],
        'built': [(5.51, 6.70, 'It has taken root.')],
        'researched': [(7.92, 10.11, 'The old songs teach us something new.')],
        'needGold': [(11.26, 12.70, 'We need more gold.')],
        'needWood': [(13.65, 14.93, 'We need more lumber.')],
        'needFood': [(16.05, 17.84, 'We need more berry gardens.')],
        'mineEmpty': [(18.94, 20.80, 'Our gold mine has run dry.')],
        'victory': [(21.98, 24.58, 'The Evergreen stands. Victory!')],
        'defeat': [(25.78, 28.25, 'The leaves have fallen. We are beaten.')],
        'wave': [(29.43, 30.66, 'More of them are coming!')],
        'start': [(31.75, 34.45, 'The Evergreen wakes. Lead us well.')],
        'needOil': [(35.66, 36.80, 'We need more oil.')],
        'rigEmpty': [(37.96, 39.66, 'Our reed pump has run dry.')],
        'flood': [(40.77, 42.40, 'The water is rising!')],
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
    'bark': (1.40, 0.65, (1, 2)),
    'lullaby': (2.60, 0.60, (1, 2)),
    'hush': (2.20, 0.60, (1, 2)),
    'bloom': (2.60, 0.75, (1, 2)),
    'volley': (1.70, 0.85, (1, 2)),
}
# Campaign speakers who pause longer inside a line than between two of them.
SPLITS = {
    'wren': [(0.1, 5.4), (6.4, 9.6), (10.6, 20.9), (21.9, 28.0), (29.0, 33.4), (34.3, 40.4), (40.4, 44.3), (44.4, 51.2)],
    'mog': [(0.0, 7.0), (7.9, 13.4), (14.5, 26.1), (27.3, 29.5), (30.3, 36.3), (37.2, 43.9)],
}

AMBIENCE = {'sea': 'sea_1'}
LANDS = ('winter', 'wastes')
MUSIC = ('sea', 'story', 'elf')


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
