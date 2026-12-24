// Written by tools/audio/cut.py. Times are seconds into each file:
// voices.<speaker>.<category> = [start, duration, words], effects.<name> and animals.<name> = [start, duration].
// lands.<season> = [start, duration] of the part that repeats, music.<track> and story.<line> are the lengths of whole files.

export const AUDIO = {
  "voices": {
    "human_peasant": {
      "select": [
        [0.12, 0.9, "Morning, boss!"],
        [1.14, 1.055, "What needs building?"],
        [2.315, 1.825, "Hands are clean. Mostly."],
        [4.26, 0.6, "You called?"]
      ],
      "ack": [
        [4.98, 0.825, "On my way!"],
        [5.925, 0.815, "Right you are!"],
        [6.86, 0.955, "I'll see to it."],
        [7.935, 1.665, "Click, clack, coming through!"]
      ],
      "attack": [
        [9.72, 2.67, "Me? Fight? Oh dear."],
        [12.509, 1.625, "I'll hit it with my shovel!"],
        [14.254, 1.335, "For my turnips!"]
      ],
      "annoyed": [
        [15.709, 2.59, "Oi! Stop poking, I'm plastic!"],
        [18.419, 2.555, "I've lost my hat. It just popped off."],
        [21.094, 2.055, "My hands don't even bend, you know."]
      ],
      "done": [
        [23.269, 2.04, "All built! Mind the studs."]
      ],
      "ready": [
        [25.429, 1.73, "New lad, reporting in!"]
      ]
    },
    "human_footman": {
      "select": [
        [0.12, 0.91, "Shield's up."],
        [1.15, 1.34, "Standing by, commander."],
        [2.61, 0.78, "What's the order?"],
        [3.51, 1.1, "Sword's sharp."]
      ],
      "ack": [
        [4.73, 0.81, "Marching!"],
        [5.66, 0.835, "Moving out."],
        [6.615, 0.815, "On the double."],
        [7.549, 0.74, "Understood."]
      ],
      "attack": [
        [8.409, 1.17, "Break their line!"],
        [9.699, 1.305, "To pieces with them!"],
        [11.124, 1.05, "For the kingdom!"]
      ],
      "annoyed": [
        [12.294, 1.76, "Poke the enemy, not me."],
        [14.174, 2.86, "I've been standing like this since the box was opened."],
        [17.154, 2.81, "My knees don't bend. Nobody warned me."]
      ],
      "ready": [
        [20.084, 2.235, "Shield in hand, ready to march."]
      ]
    },
    "human_archer": {
      "select": [
        [0.12, 0.97, "Eyes open."],
        [1.21, 1.845, "I see everything from here."],
        [3.175, 2.395, "Need something far away to fall over?"],
        [5.69, 1.12, "String's taut."]
      ],
      "ack": [
        [6.93, 1.205, "Light on my feet."],
        [8.255, 0.95, "Already there!"],
        [9.324, 1.405, "Quick and quiet."],
        [10.849, 0.55, "Going!"]
      ],
      "attack": [
        [11.519, 1.49, "Nock and loose!"],
        [13.129, 1.405, "Straight through the stud!"],
        [14.654, 1.355, "They won't hear it coming."]
      ],
      "annoyed": [
        [16.129, 2.59, "Click me again and I'll miss on purpose."],
        [18.839, 1.83, "Are you lost, or just bored?"],
        [20.789, 3.135, "I had forty arrows this morning. Check under the sofa."]
      ],
      "ready": [
        [24.044, 1.98, "Bow strung. Point me at something."]
      ]
    },
    "human_knight": {
      "select": [
        [0.12, 1.455, "Do be brief."],
        [1.695, 1.7, "My steed is impatient."],
        [3.515, 1.72, "At your service, naturally."],
        [5.355, 1.115, "Yes, yes?"]
      ],
      "ack": [
        [6.589, 1.71, "Onward, noble steed!"],
        [8.419, 1.235, "With panache."],
        [9.774, 0.85, "We ride."],
        [10.744, 1.195, "Try to keep up."]
      ],
      "attack": [
        [12.059, 0.88, "Have at them!"],
        [13.059, 2.225, "Charge! And mind the paintwork!"],
        [15.404, 2.485, "I shall be insufferable about this victory."]
      ],
      "annoyed": [
        [18.009, 1.67, "Unhand my plume!"],
        [19.799, 1.995, "One does not poke a knight."],
        [21.914, 3.9, "The horse is moulded to me. We've made peace with it."]
      ],
      "ready": [
        [25.934, 2.56, "A knight has arrived. You may applaud."]
      ]
    },
    "orc_peasant": {
      "select": [
        [0.12, 1.21, "Huh? What?"],
        [1.45, 0.96, "Me listening!"],
        [2.53, 1.165, "Boss want something?"],
        [3.815, 0.79, "Is it lunch?"]
      ],
      "ack": [
        [4.725, 1.3, "Okay, okay!"],
        [6.144, 0.945, "Me do it!"],
        [7.209, 0.975, "Go go go!"],
        [8.304, 1.87, "Fine, me carry."]
      ],
      "attack": [
        [10.294, 1.16, "Me bonk it!"],
        [11.574, 1.1, "Bite the ankles!"],
        [12.794, 1.765, "Small but spiky!"]
      ],
      "annoyed": [
        [14.679, 2.085, "Ow! That my good arm!"],
        [16.884, 1.465, "Me not a button!"],
        [18.469, 2.3, "Poke again, me bite finger."]
      ],
      "done": [
        [20.889, 2.32, "Built it! Only three bits left over."]
      ],
      "ready": [
        [23.329, 2.04, "Fresh from box! What me do?"]
      ]
    },
    "orc_footman": {
      "select": [
        [0.12, 1.35, "Grunt hear you."],
        [1.59, 1.57, "Hrrm. Speak."],
        [3.28, 1.555, "Axe is hungry."],
        [4.955, 1.18, "What we smash?"]
      ],
      "ack": [
        [6.255, 1.165, "Grunt go."],
        [7.54, 1.39, "Stomp, stomp."],
        [9.049, 1.645, "Good. Walking."],
        [10.814, 0.985, "It is done."]
      ],
      "attack": [
        [11.919, 1.505, "Smash to bricks!"],
        [13.544, 1.005, "Crush them!"],
        [14.669, 1.265, "For the clan!"]
      ],
      "annoyed": [
        [16.054, 1.34, "Finger go away."],
        [17.514, 5.7, "Grunt count to three. One... two... what come after two?"],
        [23.334, 3.03, "Skull on belt was last one who poke."]
      ],
      "ready": [
        [26.484, 2.25, "Grunt is here. Where is fight?"]
      ]
    },
    "orc_archer": {
      "select": [
        [0.12, 2.31, "Got axes. Got plenty."],
        [2.55, 1.215, "Who wants one?"],
        [3.885, 1.3, "Yes?"],
        [5.305, 1.38, "Throwing arm's warm."]
      ],
      "ack": [
        [6.805, 1.46, "Running, running!"],
        [8.385, 1.24, "On it."],
        [9.745, 0.885, "Quick feet!"],
        [10.75, 1.62, "Over there? Easy."]
      ],
      "attack": [
        [12.49, 0.72, "Catch!"],
        [13.33, 1.79, "Heads up! Heads off!"],
        [15.239, 1.61, "Spinny spinny chop!"]
      ],
      "annoyed": [
        [16.969, 2.66, "Next one's got your name on it."],
        [19.749, 1.92, "Stop it, I'm juggling!"],
        [21.789, 2.865, "I throw axes for a living. Think about it."]
      ],
      "ready": [
        [24.774, 2.04, "Axes packed! Who's first?"]
      ]
    },
    "orc_knight": {
      "select": [
        [0.12, 2.18, "The wolf smells you."],
        [2.42, 1.415, "We hunger."],
        [3.955, 1.33, "Name the prey."],
        [5.404, 1.995, "Speak. He bites."]
      ],
      "ack": [
        [7.519, 1.255, "Run, beast!"],
        [8.894, 1.41, "The hunt moves."],
        [10.424, 1.065, "On the wind."],
        [11.609, 0.91, "Swift."]
      ],
      "attack": [
        [12.639, 1.275, "Tear them apart!"],
        [14.034, 1.51, "Blood and bricks!"],
        [15.664, 1.285, "Ride them down!"]
      ],
      "annoyed": [
        [17.069, 1.73, "Do not pet the wolf."],
        [18.919, 1.745, "He thinks you are a chew toy."],
        [20.784, 3.82, "The wolf chose me. I had no say."]
      ],
      "ready": [
        [24.724, 1.535, "The pack grows."]
      ]
    },
    "human_herald": {
      "townAttacked": [
        [0.12, 1.58, "Our town is under attack!"]
      ],
      "troopsAttacked": [
        [1.82, 1.645, "Our troops are under attack!"]
      ],
      "built": [
        [3.585, 1.43, "Construction complete."]
      ],
      "researched": [
        [5.135, 1.27, "Research complete."]
      ],
      "needGold": [
        [6.525, 1.475, "We need more gold."]
      ],
      "needWood": [
        [8.12, 1.26, "We need more lumber."]
      ],
      "needFood": [
        [9.5, 1.495, "We need more farms."]
      ],
      "mineEmpty": [
        [11.115, 1.925, "Our gold mine has run dry."]
      ],
      "victory": [
        [13.16, 1.825, "Victory is ours!"]
      ],
      "defeat": [
        [15.104, 1.5, "We have been defeated."]
      ],
      "wave": [
        [16.724, 1.505, "A new wave approaches!"]
      ],
      "start": [
        [18.349, 1.93, "The kingdom awaits your orders."]
      ],
      "needOil": [
        [20.399, 1.385, "We need more oil."]
      ],
      "rigEmpty": [
        [21.904, 2.19, "Our oil platform has run dry."]
      ],
      "flood": [
        [24.214, 1.415, "The sea is rising!"]
      ]
    },
    "orc_herald": {
      "townAttacked": [
        [0.12, 1.455, "They attack our camp!"]
      ],
      "troopsAttacked": [
        [1.695, 2.07, "Our warriors are under attack!"]
      ],
      "built": [
        [3.885, 0.965, "It is built."]
      ],
      "researched": [
        [4.97, 1.995, "The forge learns new tricks."]
      ],
      "needGold": [
        [7.085, 1.3, "Need more gold."]
      ],
      "needWood": [
        [8.505, 1.22, "Need more lumber."]
      ],
      "needFood": [
        [9.845, 1.53, "Need more hog pens."]
      ],
      "mineEmpty": [
        [11.494, 1.425, "The mine is empty."]
      ],
      "victory": [
        [13.039, 2.28, "Victory! Crush what is left!"]
      ],
      "defeat": [
        [15.439, 1.205, "We are broken."]
      ],
      "wave": [
        [16.764, 1.39, "More enemies come!"]
      ],
      "start": [
        [18.274, 2.235, "The clan waits, warlord."]
      ],
      "needOil": [
        [20.629, 1.25, "Need more oil."]
      ],
      "rigEmpty": [
        [21.999, 1.76, "The tar rig is dry."]
      ],
      "flood": [
        [23.879, 1.4, "The water comes!"]
      ]
    },
    "human_champion": {
      "select": [
        [0.12, 0.77, "Thorne here."],
        [1.01, 1.46, "The shore holds."],
        [2.59, 1.335, "Speak plainly."],
        [4.045, 1.515, "Yes? I'm listening."]
      ],
      "ack": [
        [5.68, 1.645, "Shields up, moving."],
        [7.445, 0.775, "With me!"],
        [8.34, 0.99, "At once."],
        [9.45, 1.58, "Good. We march."]
      ],
      "attack": [
        [11.149, 1.305, "For the Shore Guard!"],
        [12.574, 2.335, "Hold the line, then break theirs!"],
        [15.029, 1.08, "No further!"]
      ],
      "annoyed": [
        [16.229, 2.32, "I have a wall to run, you know."],
        [18.669, 5.6, "My cape is one solid piece. It does not flow. Ask anyone."],
        [24.389, 3.72, "Eleven quiet years. I miss them."]
      ],
      "cast": [
        [28.229, 2.7, "Stand fast! Not one step back!"]
      ]
    },
    "human_captain": {
      "select": [
        [0.12, 1.44, "Aye, that's me."],
        [1.68, 0.9, "What's the job?"],
        [2.7, 2.675, "Is it legal? Never mind."],
        [5.495, 0.87, "Captain's listening."]
      ],
      "ack": [
        [6.485, 1.23, "Tide's with us!"],
        [7.835, 1.185, "On my way, love."],
        [9.14, 1.08, "Easy as tea."],
        [10.34, 1.16, "Hoist and go!"]
      ],
      "attack": [
        [11.62, 1.66, "Let's make some noise!"],
        [13.4, 1.31, "Nothing personal!"],
        [14.83, 1.575, "Mind your eyebrows!"]
      ],
      "annoyed": [
        [16.525, 2.42, "If it's about the lace, I know nothing."],
        [19.065, 3.12, "I've been marooned on better islands than this."],
        [22.305, 2.99, "Careful. Some of my pockets are ticking."]
      ],
      "cast": [
        [25.415, 2.52, "Fire in the hole! Everybody duck!"]
      ]
    },
    "orc_champion": {
      "select": [
        [0.12, 1.615, "Splitoak listens."],
        [1.855, 1.82, "What is broken now?"],
        [3.795, 2.08, "Speak. The hogs are hungry."],
        [5.995, 0.95, "Chief's here."]
      ],
      "ack": [
        [7.065, 0.905, "We move."],
        [8.09, 1.54, "Clans, with me!"],
        [9.75, 1.875, "Good ground. We take it."],
        [11.745, 0.795, "Hrm. Fine."]
      ],
      "attack": [
        [12.659, 1.555, "For the drowned hills!"],
        [14.334, 0.865, "Split them!"],
        [15.319, 2.065, "You picked the wrong grandmother!"]
      ],
      "annoyed": [
        [17.504, 4.33, "I chop firewood with this axe. Do not make me un-retire it."],
        [21.954, 1.63, "Do I look like I have knees?"],
        [23.704, 2.13, "Poke the sea. It deserves it."]
      ],
      "cast": [
        [25.954, 2.505, "Clans! Louder than the sea!"]
      ]
    },
    "orc_captain": {
      "select": [
        [0.12, 3.255, "Hm? Is it going to rain? It is now."],
        [3.495, 3.34, "Old Mog hears you. So does that cloud."],
        [6.955, 1.485, "Yes, yes, what?"],
        [8.56, 2.39, "My elbow says storm."]
      ],
      "ack": [
        [11.07, 2.18, "Walking, walking."],
        [13.37, 1.88, "The wind goes there too."],
        [15.37, 2.43, "Coming! Don't rush the weather."],
        [17.92, 1.98, "Oh, very well."]
      ],
      "attack": [
        [20.02, 1.85, "Down comes the sky!"],
        [21.99, 1.78, "Thunder has your name!"],
        [23.89, 2.12, "Say hello to my cloud!"]
      ],
      "annoyed": [
        [26.13, 2.295, "Stop that, or I'll hail on you."],
        [28.545, 3.82, "Seventy years of weather, and nobody brings a hat."],
        [32.484, 4.38, "The static in this plastic is terrible. Very useful, though."]
      ],
      "cast": [
        [36.984, 2.74, "Come down, you lazy cloud! Now!"]
      ]
    },
    "human_sailor": {
      "select": [
        [0.12, 1.28, "All hands ready!"],
        [1.52, 1.925, "She floats. Mostly."],
        [3.565, 1.115, "Where to, skipper?"],
        [4.8, 1.325, "Decks are swabbed."]
      ],
      "ack": [
        [6.245, 0.885, "Aye aye!"],
        [7.25, 1.28, "Setting sail!"],
        [8.65, 1.38, "Wind's behind us!"],
        [10.15, 0.9, "Full ahead!"]
      ],
      "attack": [
        [11.17, 1.375, "Run out the guns!"],
        [12.665, 1.44, "Give 'em a broadside!"],
        [14.225, 1.24, "Sink the lot!"]
      ],
      "annoyed": [
        [15.584, 2.42, "Don't rock the boat. No, really."],
        [18.124, 2.51, "There's no plug in this hull. We checked twice."],
        [20.754, 3.575, "I get seasick, me. Nobody asked."]
      ],
      "ready": [
        [24.449, 1.63, "Fresh out of dry dock!"]
      ]
    },
    "orc_sailor": {
      "select": [
        [0.12, 2.15, "Raft floats. Is good."],
        [2.39, 0.95, "Where we row?"],
        [3.46, 1.43, "Smell that tar."],
        [5.01, 1.125, "Drum is ready."]
      ],
      "ack": [
        [6.255, 1.555, "Row! Row!"],
        [7.93, 1.03, "Pull, you lot!"],
        [9.08, 1.18, "Over the wet bit."],
        [10.38, 3.19, "Boom, boom, boom. That's rowing."]
      ],
      "attack": [
        [13.69, 0.99, "Ram them!"],
        [14.8, 1.985, "Set their sails on fire!"],
        [16.905, 1.57, "Feed them to the fish!"]
      ],
      "annoyed": [
        [18.595, 2.45, "Water is just floor that gave up."],
        [21.164, 3.125, "Who drew the face on the boat? Is good face."],
        [24.409, 2.78, "Raft goes in circles if you poke one side."]
      ],
      "ready": [
        [27.309, 2.455, "New boat! Nobody fell off yet!"]
      ]
    },
    "human_catapult": {
      "select": [
        [0.12, 1.97, "Loaded and cranky."],
        [2.21, 2.16, "Big rock, short fuse."],
        [4.49, 1.52, "Need a hole in something?"],
        [6.13, 1.2, "Arm's wound."]
      ],
      "ack": [
        [7.45, 1.4, "Wheels turning!"],
        [8.97, 1.235, "Mind your toes!"],
        [10.325, 2.345, "Slow and heavy, coming up."],
        [12.79, 1.05, "Pushing!"]
      ],
      "attack": [
        [13.96, 1.13, "Let fly!"],
        [15.21, 1.655, "Here comes the heavy post!"],
        [16.985, 2.26, "Duck! No, not you lot!"]
      ],
      "annoyed": [
        [19.365, 2.28, "Stand in the spoon. Go on."],
        [21.765, 2.04, "Every rock is hand picked."],
        [23.925, 2.485, "It's all in the elbow, and I haven't got one."]
      ],
      "ready": [
        [26.53, 2.225, "Catapult's built. Where's the wall?"]
      ]
    },
    "human_flyer": {
      "select": [
        [0.12, 1.035, "Wings up!"],
        [1.275, 1.82, "I can see your house from here."],
        [3.215, 1.56, "The view's lovely."],
        [4.895, 0.935, "Feathers ready."]
      ],
      "ack": [
        [5.95, 1.395, "Catching the breeze!"],
        [7.465, 1.585, "Up and over!"],
        [9.17, 1.265, "Swooping!"],
        [10.555, 1.405, "No traffic up here."]
      ],
      "attack": [
        [12.08, 1.0, "Diving!"],
        [13.2, 1.25, "Talons out!"],
        [14.57, 1.08, "From above!"]
      ],
      "annoyed": [
        [15.77, 3.775, "Look down? Never. Worst part of the job."],
        [19.665, 3.4, "He eats forty fish a day. I eat what's left."],
        [23.185, 3.65, "Strictly speaking, neither of us bends at the waist."]
      ],
      "ready": [
        [26.955, 2.53, "Eagle's saddled. Hold onto your hat."]
      ]
    },
    "orc_catapult": {
      "select": [
        [0.12, 1.47, "Rock is ready."],
        [1.71, 1.02, "What we flatten?"],
        [2.85, 1.95, "Big spoon, big boom."],
        [4.92, 1.16, "Who's got the next rock?"]
      ],
      "ack": [
        [6.2, 0.77, "Roll it!"],
        [7.09, 1.11, "Heave!"],
        [8.32, 1.545, "Wheels go squeak."],
        [9.985, 1.025, "Out the way!"]
      ],
      "attack": [
        [11.13, 1.0, "Throw the rock!"],
        [12.25, 0.875, "Knock knock!"],
        [13.245, 1.185, "Make it flat!"]
      ],
      "annoyed": [
        [14.55, 2.715, "Rock came from your garden. Sorry."],
        [17.385, 3.1, "We tried throwing Grubb once. Great distance."],
        [20.605, 2.31, "Poke the spoon, lose the finger."]
      ],
      "ready": [
        [23.035, 2.48, "Lobber's done! It throws rocks!"]
      ]
    },
    "orc_flyer": {
      "select": [
        [0.12, 1.81, "The drake listens."],
        [2.05, 2.905, "Warm up here. Very warm."],
        [5.075, 1.3, "What shall we toast?"],
        [6.495, 1.815, "Smoke and wings."]
      ],
      "ack": [
        [8.43, 1.37, "On hot air."],
        [9.92, 1.28, "We glide."],
        [11.32, 0.8, "Higher."],
        [12.24, 1.9, "The sky makes room."]
      ],
      "attack": [
        [14.26, 0.92, "Burn!"],
        [15.299, 0.995, "Toast them!"],
        [16.414, 1.87, "Melt their little studs!"]
      ],
      "annoyed": [
        [18.404, 3.485, "Do not poke the drake. He is a fire hazard."],
        [22.009, 2.595, "He hiccups, and we lose a tent."],
        [24.724, 3.53, "Plastic and fire. Nobody thought this through."]
      ],
      "ready": [
        [28.374, 2.745, "A drake is hatched. Move the hay."]
      ]
    },
    "human_caster": {
      "select": [
        [0.12, 1.055, "Lamp's lit!"],
        [1.295, 1.3, "Mind the glass, please."],
        [2.715, 1.12, "Where's it dark?"],
        [3.955, 2.06, "Oil, wick, good cheer."]
      ],
      "ack": [
        [6.135, 1.215, "Lighting the way!"],
        [7.47, 0.88, "Off I trot."],
        [8.47, 2.16, "Steady flame, steady feet."],
        [10.75, 1.1, "Right behind you."]
      ],
      "attack": [
        [11.97, 1.3, "Feel the glow!"],
        [13.39, 1.54, "Quack, if you please!"],
        [15.05, 1.5, "Lights on, everybody!"]
      ],
      "annoyed": [
        [16.67, 2.68, "I can see you, you know. I have a lamp."],
        [19.47, 4.48, "The flame isn't real. It's see-through orange. Don't tell the others."],
        [24.07, 2.395, "I've mended worse. With glue."]
      ],
      "ready": [
        [26.585, 3.06, "Lamp filled, sleeves rolled. Who's hurt?"]
      ]
    },
    "orc_caster": {
      "select": [
        [0.12, 1.82, "The mud's warm, dearie."],
        [2.06, 1.42, "Something's bubbling."],
        [3.6, 2.755, "What'll it be? Hex or soup?"],
        [6.475, 1.56, "The frogs said you'd come."]
      ],
      "ack": [
        [8.155, 1.775, "Squelch, squelch."],
        [10.05, 1.44, "On my way, sweetling."],
        [11.61, 1.215, "Hobbling over."],
        [12.945, 1.58, "The bog goes with me."]
      ],
      "attack": [
        [14.645, 1.92, "Into the pot with you!"],
        [16.685, 1.84, "Wakey wakey, old bones!"],
        [18.645, 2.18, "Up to the knees, all of you!"]
      ],
      "annoyed": [
        [20.945, 2.1, "Poke me again, and you're soup."],
        [23.165, 3.05, "There's a frog under this hat. He's not happy."],
        [26.335, 4.09, "My nose and my face are one piece. Took them four tries."]
      ],
      "ready": [
        [30.545, 3.94, "Fresh from the bog! Don't mind the smell."]
      ]
    },
    "human_barrow": {
      "select": [
        [0.12, 1.525, "Nobody sneeze."],
        [1.765, 2.395, "Y-yes? Not so loud!"],
        [4.28, 2.58, "It's perfectly safe. I'm told."],
        [6.98, 2.005, "Standing very still, sir."]
      ],
      "ack": [
        [9.105, 1.375, "Gently does it."],
        [10.6, 1.135, "Mind the bumps!"],
        [11.855, 1.96, "No running. No running!"],
        [13.935, 1.795, "Everybody step back, please."]
      ],
      "attack": [
        [15.85, 2.415, "The fuse is lit! Why is it lit?"],
        [18.385, 2.11, "Stand clear! Me too!"],
        [20.615, 1.95, "Oh dear, oh dear, oh dear!"]
      ],
      "annoyed": [
        [22.685, 2.36, "Do not poke the man with the barrel!"],
        [25.165, 3.71, "I asked for the bakery. They gave me this."],
        [28.995, 3.755, "The label says keep away from fire. That's all it says."]
      ],
      "ready": [
        [32.87, 2.255, "Powder's here! Nobody clap."]
      ]
    },
    "orc_barrow": {
      "select": [
        [0.12, 2.0, "Keg's full. Head's empty."],
        [2.24, 1.98, "Something need flattening?"],
        [4.34, 2.665, "Named the keg. It's called Keg."],
        [7.125, 1.295, "Ready to roll!"]
      ],
      "ack": [
        [8.54, 1.665, "Rolling, rolling!"],
        [10.325, 1.19, "Out the way!"],
        [11.635, 1.805, "Downhill's the best bit!"],
        [13.56, 1.345, "Keg goes first."]
      ],
      "attack": [
        [15.025, 2.79, "Big noise coming!"],
        [17.935, 1.645, "Special delivery!"],
        [19.7, 1.195, "Catch this!"]
      ],
      "annoyed": [
        [21.015, 3.44, "Don't shake it. All right, shake it!"],
        [24.575, 2.91, "What's the string for? Nobody tells me."],
        [27.605, 3.735, "The last one with this job? Went far. Very far."]
      ],
      "ready": [
        [31.46, 3.51, "Got a keg! Got a match! Got a plan? No."]
      ]
    },
    "human_scout": {
      "select": [
        [0.12, 1.855, "Spyglass at the ready!"],
        [2.095, 1.795, "Oh, look! A sheep!"],
        [4.01, 1.11, "Hello, down there!"],
        [5.24, 2.255, "Is it windy, or is it me?"]
      ],
      "ack": [
        [7.615, 1.08, "Drifting that way!"],
        [8.815, 1.155, "Wind permitting."],
        [10.09, 1.06, "Casting off!"],
        [11.27, 1.87, "Gently, gently."]
      ],
      "attack": [
        [13.26, 2.34, "With what? I have a spyglass!"],
        [15.72, 1.55, "I could wave at them."],
        [17.39, 2.025, "I'll stare at them. Firmly."]
      ],
      "annoyed": [
        [19.535, 1.62, "Please don't poke the balloon."],
        [21.275, 3.57, "My whole job is looking down. I hate looking down."],
        [24.965, 3.045, "The basket came with a picnic. It's gone now."]
      ],
      "ready": [
        [28.13, 3.07, "Balloon's up! Is that rope supposed to do that?"]
      ]
    },
    "orc_scout": {
      "select": [
        [0.12, 1.69, "Me is bird!"],
        [1.93, 2.015, "Everybody so tiny!"],
        [4.065, 2.245, "What? Wind is loud!"],
        [6.43, 1.205, "Kite likes you."]
      ],
      "ack": [
        [7.755, 1.025, "Whee!"],
        [8.9, 1.525, "Wind, go that way!"],
        [10.545, 1.905, "Leaning! Leaning!"],
        [12.57, 1.13, "Flap, flap!"]
      ],
      "attack": [
        [13.82, 1.94, "Me drop a boot on them!"],
        [15.88, 1.92, "Me make scary shadow!"],
        [17.919, 1.97, "Me spit! From high!"]
      ],
      "annoyed": [
        [20.009, 2.0, "Somebody holds the string, yes?"],
        [22.129, 1.82, "Nobody told me how to land."],
        [24.069, 3.525, "Both hands busy. Nose itchy. Very bad."]
      ],
      "ready": [
        [27.714, 2.635, "Kite is sewn! Throw me off something!"]
      ]
    },
    "elf_peasant": {
      "select": [
        [0.12, 1.275, "Basket's ready!"],
        [1.515, 2.49, "Shh, the berries are listening."],
        [4.125, 1.32, "What are we growing?"],
        [5.565, 2.175, "Mushrooms or lumber?"]
      ],
      "ack": [
        [7.86, 1.02, "Off I skip!"],
        [9.0, 1.76, "Watering can in hand!"],
        [10.88, 1.185, "Right away, petal."],
        [12.185, 1.365, "Mind the seedlings!"]
      ],
      "attack": [
        [13.67, 1.33, "I'll prune them!"],
        [15.12, 1.915, "Get off my flower bed!"],
        [17.155, 3.26, "It's a very small hatchet, but it's angry!"]
      ],
      "annoyed": [
        [20.535, 1.79, "You're standing in the parsley."],
        [22.445, 2.61, "My ears click off. Don't try it."],
        [25.175, 3.425, "That tickles. Everything tickles."]
      ],
      "done": [
        [28.72, 2.205, "All grown! Give it some water."]
      ],
      "ready": [
        [31.045, 2.645, "Fresh as a daisy! Where's my basket?"]
      ]
    },
    "elf_footman": {
      "select": [
        [0.12, 0.99, "Briars up."],
        [1.23, 1.225, "Thorns out."],
        [2.575, 1.295, "The hedge holds."],
        [3.99, 1.05, "Point me somewhere."]
      ],
      "ack": [
        [5.16, 1.325, "Quick and straight."],
        [6.605, 1.335, "Spears forward."],
        [8.06, 1.66, "As the briar grows."],
        [9.84, 0.775, "Moving."]
      ],
      "attack": [
        [10.735, 1.41, "Pointy end first!"],
        [12.265, 1.365, "For the Evergreen!"],
        [13.75, 1.3, "Mind the thorns!"]
      ],
      "annoyed": [
        [15.17, 2.85, "Every rose has me standing in front of it."],
        [18.14, 3.055, "My spear is taller than you. Think about that."],
        [21.315, 2.185, "Stop rustling my leaves."]
      ],
      "ready": [
        [23.62, 2.635, "Briar Guard. Freshly sharpened."]
      ]
    },
    "elf_archer": {
      "select": [
        [0.12, 1.125, "I saw you coming."],
        [1.365, 2.16, "Three hundred paces. Easy."],
        [3.645, 1.175, "Wind from the west."],
        [4.94, 1.66, "Yes? Quietly."]
      ],
      "ack": [
        [6.72, 1.565, "Not a twig will snap."],
        [8.405, 1.3, "Long strides."],
        [9.825, 0.815, "Already gone."],
        [10.76, 0.685, "As you like."]
      ],
      "attack": [
        [11.565, 1.825, "Breathe in. Let go."],
        [13.51, 1.51, "They'll never know who."],
        [15.14, 1.905, "One arrow. One problem."]
      ],
      "annoyed": [
        [17.165, 3.08, "I can hit an acorn from here. You are bigger."],
        [20.365, 3.48, "The bow is taller than I am. Yes. Very funny."],
        [23.965, 1.64, "You're breathing on my bowstring."]
      ],
      "ready": [
        [25.725, 2.93, "Longbow strung. I only need to see it once."]
      ]
    },
    "elf_knight": {
      "select": [
        [0.12, 1.775, "He only steers when he wants to."],
        [2.015, 1.16, "Mind the antlers!"],
        [3.295, 1.055, "Saddle's warm!"],
        [4.47, 1.175, "Where's the fun, then?"]
      ],
      "ack": [
        [5.765, 0.56, "Hup, hup!"],
        [6.445, 0.905, "Over the hedge!"],
        [7.47, 1.265, "Hold on to your ears!"],
        [8.855, 0.84, "Race you there!"]
      ],
      "attack": [
        [9.815, 1.185, "Antlers down!"],
        [11.12, 1.15, "Straight through them!"],
        [12.39, 2.26, "Here comes the forest!"]
      ],
      "annoyed": [
        [14.77, 2.255, "Somebody hung a hat on him this morning."],
        [17.145, 2.99, "He's not a reindeer. He's very sore about it."],
        [20.255, 2.775, "The antlers clip off. He's sore about that, too."]
      ],
      "ready": [
        [23.15, 2.98, "One stag, one rider, no brakes!"]
      ]
    },
    "elf_catapult": {
      "select": [
        [0.12, 1.495, "Big acorn, pet!"],
        [1.735, 1.415, "She's bent right back!"],
        [3.27, 1.0, "Who wants a tree?"],
        [4.39, 0.78, "Cup's full!"]
      ],
      "ack": [
        [5.29, 1.25, "Rolling along!"],
        [6.66, 1.12, "Logs are turning!"],
        [7.9, 1.13, "Mind your toes, pet!"],
        [9.15, 1.645, "Slow and sappy!"]
      ],
      "attack": [
        [10.915, 1.365, "Let her spring!"],
        [12.4, 1.11, "Nut's away!"],
        [13.63, 1.435, "Plant that in your roof!"]
      ],
      "annoyed": [
        [15.185, 3.095, "Squirrels follow us everywhere. Everywhere!"],
        [18.4, 2.47, "In a hundred years, that'll be a lovely oak."],
        [20.99, 2.77, "Don't sit in the cup, pet. We lost Basil that way."]
      ],
      "ready": [
        [23.88, 2.72, "Acorn Slinger's here! Duck when it creaks!"]
      ]
    },
    "elf_barrow": {
      "select": [
        [0.12, 1.445, "Nobody breathe in."],
        [1.685, 2.835, "It's quivering. Why is it quivering?"],
        [4.64, 1.485, "Arm's length, everybody!"],
        [6.245, 1.63, "Yes? Whisper it."]
      ],
      "ack": [
        [7.995, 1.925, "Very, very smoothly."],
        [10.04, 1.82, "Was that a bump? Was that a bump?"],
        [11.98, 1.075, "Holding my breath!"],
        [13.175, 1.13, "Wheeling the thing."]
      ],
      "attack": [
        [14.425, 2.02, "It's going! It's going!"],
        [16.565, 1.415, "Cover your noses!"],
        [18.1, 2.85, "I picked it myself, and I'm sorry!"]
      ],
      "annoyed": [
        [21.07, 3.01, "Don't poke it! Poke me instead! Ow."],
        [24.2, 3.3, "They asked if I like mushrooms. I said yes."],
        [27.62, 2.48, "If I sneeze, we all move house."]
      ],
      "ready": [
        [30.22, 3.515, "One puffball, extra ripe. Oh dear."]
      ]
    },
    "elf_scout": {
      "select": [
        [0.12, 0.96, "Make a wish!"],
        [1.2, 1.75, "Everything's so little!"],
        [3.07, 2.35, "Floating! Still floating!"],
        [5.54, 1.4, "Hello, treetops!"]
      ],
      "ack": [
        [7.06, 1.15, "If the wind says so!"],
        [8.33, 1.06, "Fluff away!"],
        [9.51, 2.045, "Whee! But slowly!"],
        [11.675, 1.155, "Drifting over!"]
      ],
      "attack": [
        [12.95, 1.295, "I could tickle them!"],
        [14.365, 1.955, "Me? I'm a seed!"],
        [16.44, 1.845, "I'll land on them. Softly!"]
      ],
      "annoyed": [
        [18.405, 2.93, "Don't blow! Whatever you do, don't blow!"],
        [21.455, 2.825, "Somebody made a wish on me. Very rude."],
        [24.4, 2.26, "What goes up comes down as a lawn."]
      ],
      "ready": [
        [26.78, 2.63, "Picked, puffed, and off I go!"]
      ]
    },
    "elf_flyer": {
      "select": [
        [0.12, 2.69, "Shh. She's resting her wings."],
        [2.93, 3.0, "Soft wings, sharp arrows."],
        [6.05, 1.125, "We like lamps."],
        [7.295, 1.065, "Yes, little one?"]
      ],
      "ack": [
        [8.48, 1.33, "Flutter, flutter."],
        [9.93, 1.5, "Towards the light."],
        [11.55, 1.615, "Quiet as dust."],
        [13.285, 0.935, "Up we go."]
      ],
      "attack": [
        [14.34, 1.3, "From the dark!"],
        [15.76, 1.2, "Down, my lovely!"],
        [17.08, 1.33, "They left a light on!"]
      ],
      "annoyed": [
        [18.53, 2.49, "She ate my coat. I forgave her."],
        [21.139, 3.29, "Not a butterfly. We don't say butterfly."],
        [24.549, 3.225, "Please dim that lantern, or we'll be here all night."]
      ],
      "ready": [
        [27.894, 2.8, "She's out of her cocoon. Mind the knitwear."]
      ]
    },
    "elf_caster": {
      "select": [
        [0.12, 1.155, "Any requests?"],
        [1.395, 1.945, "I'm in tune. Are you?"],
        [3.46, 1.67, "The strings are warm."],
        [5.25, 0.905, "Hum it for me."]
      ],
      "ack": [
        [6.275, 0.825, "On the beat."],
        [7.22, 1.655, "Softly, softly."],
        [8.995, 1.63, "I know the way by heart."],
        [10.745, 1.865, "Walking in three-four time."]
      ],
      "attack": [
        [12.73, 1.81, "This one's a lullaby."],
        [14.66, 1.86, "Sleep well, darlings!"],
        [16.64, 2.18, "And now, the loud bit!"]
      ],
      "annoyed": [
        [18.94, 3.71, "No, I don't know that one. Nobody knows that one."],
        [22.77, 3.04, "One string is a rubber band. Guess which."],
        [25.93, 2.55, "Shh. You clapped between the verses."]
      ],
      "ready": [
        [28.6, 2.685, "The harp's tuned. Let's have some quiet."]
      ]
    },
    "elf_sailor": {
      "select": [
        [0.12, 1.5, "The leaf's afloat!"],
        [1.74, 1.69, "She's greener than she looks."],
        [3.55, 1.06, "Where's the current?"],
        [4.73, 1.81, "Dry feet, happy crew."]
      ],
      "ack": [
        [6.66, 1.54, "Downstream we go!"],
        [8.32, 0.98, "Pushing off!"],
        [9.42, 1.305, "With the ripples!"],
        [10.845, 1.335, "Catching a breeze!"]
      ],
      "attack": [
        [12.3, 2.01, "Lanterns lit! Throw them!"],
        [14.43, 1.34, "Swans first!"],
        [15.89, 1.4, "Make some waves!"]
      ],
      "annoyed": [
        [17.41, 2.31, "It's a leaf. Of course it rocks."],
        [19.84, 2.335, "There's a frog in the bow. He outranks me."],
        [22.295, 2.965, "No, the swan doesn't talk. She judges."]
      ],
      "ready": [
        [25.38, 2.4, "Fresh off the willow! Is that a leak?"]
      ]
    },
    "elf_champion": {
      "select": [
        [0.12, 1.875, "The Evergreen listens."],
        [2.115, 0.975, "You may speak."],
        [3.21, 3.035, "I am older than this hill. Go on."],
        [6.365, 0.83, "Yes, dear?"]
      ],
      "ack": [
        [7.315, 1.55, "As the root goes."],
        [8.985, 2.745, "I shall walk. The flowers will follow."],
        [11.85, 0.695, "Gladly."],
        [12.665, 1.43, "With grace, please."]
      ],
      "attack": [
        [14.215, 1.845, "The forest says no!"],
        [16.18, 1.66, "Weeds, all of them!"],
        [17.96, 1.8, "For root and blossom!"]
      ],
      "annoyed": [
        [19.88, 2.33, "A queen is not a doorbell."],
        [22.33, 4.56, "The crown is real twigs. It itches. You will tell nobody."],
        [27.01, 3.805, "I have outlived four kingdoms and a great many fingers."]
      ],
      "cast": [
        [30.935, 2.73, "Bloom! All of you, bloom!"]
      ]
    },
    "elf_captain": {
      "select": [
        [0.12, 0.955, "What."],
        [1.195, 2.95, "Nettle. Like the plant. Yes."],
        [4.265, 0.935, "Make it quick."],
        [5.32, 1.64, "I was counting arrows."]
      ],
      "ack": [
        [7.08, 1.405, "Fine."],
        [8.605, 1.45, "I was going there anyway."],
        [10.175, 1.085, "Try to keep up."],
        [11.38, 3.17, "Don't follow me. All right, follow me."]
      ],
      "attack": [
        [14.67, 1.7, "This is going to sting!"],
        [16.49, 1.09, "Hold still!"],
        [17.7, 1.62, "Oh, now you've done it!"]
      ],
      "annoyed": [
        [19.44, 1.935, "I sting. It's in the name."],
        [21.495, 2.88, "Forty-one arrows. One of them is yours."],
        [24.495, 2.53, "There's a leaf in my hair. It lives there."]
      ],
      "cast": [
        [27.145, 2.295, "Heads down! It's raining needles!"]
      ]
    },
    "elf_herald": {
      "townAttacked": [
        [0.12, 1.655, "Our grove is under attack!"]
      ],
      "troopsAttacked": [
        [1.895, 1.92, "Our people are under attack!"]
      ],
      "built": [
        [3.935, 1.285, "It has taken root."]
      ],
      "researched": [
        [5.34, 2.3, "The old songs teach us something new."]
      ],
      "needGold": [
        [7.76, 1.55, "We need more gold."]
      ],
      "needWood": [
        [9.43, 1.375, "We need more lumber."]
      ],
      "needFood": [
        [10.925, 1.885, "We need more berry gardens."]
      ],
      "mineEmpty": [
        [12.93, 1.955, "Our gold mine has run dry."]
      ],
      "victory": [
        [15.005, 2.68, "The Evergreen stands. Victory!"]
      ],
      "defeat": [
        [17.805, 2.61, "The leaves have fallen. We are beaten."]
      ],
      "wave": [
        [20.535, 1.325, "More of them are coming!"]
      ],
      "start": [
        [21.98, 2.855, "The Evergreen wakes. Lead us well."]
      ],
      "needOil": [
        [24.955, 1.265, "We need more oil."]
      ],
      "rigEmpty": [
        [26.34, 1.81, "Our reed pump has run dry."]
      ],
      "flood": [
        [28.27, 1.58, "The water is rising!"]
      ]
    }
  },
  "effects": {
    "chop": [
      [0.12, 0.4],
      [0.64, 0.132],
      [0.892, 0.4],
      [1.412, 0.4]
    ],
    "collapse": [
      [1.932, 1.887],
      [3.939, 1.927],
      [5.986, 2.067]
    ],
    "hit": [
      [8.173, 0.4],
      [8.693, 0.194],
      [9.007, 0.293]
    ],
    "hitBuilding": [
      [9.42, 0.45],
      [9.99, 0.45]
    ],
    "bow": [
      [10.56, 0.45],
      [11.13, 0.292],
      [11.542, 0.45]
    ],
    "axe": [
      [12.112, 0.6],
      [12.832, 0.513]
    ],
    "cannon": [
      [13.464, 0.768],
      [14.352, 1.255],
      [15.727, 0.809]
    ],
    "death": [
      [16.657, 0.207],
      [16.984, 0.148],
      [17.252, 0.253]
    ],
    "build": [
      [17.625, 0.199],
      [17.944, 0.195],
      [18.259, 0.167]
    ],
    "treefall": [
      [18.545, 0.478],
      [19.143, 0.314],
      [19.577, 0.417]
    ],
    "gold": [
      [20.114, 0.641],
      [20.875, 0.373],
      [21.368, 0.436]
    ],
    "alert": [
      [21.924, 1.318],
      [23.362, 1.291]
    ],
    "meadow": [
      [24.774, 22.8]
    ],
    "catapult": [
      [47.694, 0.898],
      [48.712, 0.597],
      [49.428, 0.835],
      [50.383, 0.729]
    ],
    "fire": [
      [51.232, 0.827],
      [52.18, 0.755],
      [53.055, 0.842],
      [54.017, 0.808]
    ],
    "shot": [
      [54.945, 0.75],
      [55.815, 0.75],
      [56.685, 0.684],
      [57.49, 0.566]
    ],
    "storm": [
      [58.175, 2.005],
      [60.3, 2.085],
      [62.506, 2.302]
    ],
    "splash": [
      [64.928, 1.143],
      [66.191, 1.15],
      [67.461, 1.15],
      [68.731, 0.896]
    ],
    "sink": [
      [69.747, 1.694],
      [71.561, 1.971],
      [73.652, 1.839]
    ],
    "board": [
      [75.611, 0.253],
      [75.984, 0.185],
      [76.289, 0.322]
    ],
    "guard": [
      [76.731, 0.639],
      [77.49, 0.733]
    ],
    "warcry": [
      [78.343, 1.634],
      [80.097, 1.678]
    ],
    "powder": [
      [81.895, 0.482],
      [82.497, 0.427],
      [83.043, 0.656]
    ],
    "bell": [
      [83.819, 3.362]
    ],
    "flood": [
      [87.301, 2.845]
    ],
    "mend": [
      [90.266, 0.952],
      [91.338, 0.928],
      [92.385, 0.908]
    ],
    "duck": [
      [93.413, 1.038],
      [94.572, 1.121],
      [95.812, 0.944],
      [96.877, 0.873]
    ],
    "lightfall": [
      [97.87, 1.579],
      [99.569, 1.49]
    ],
    "frenzy": [
      [101.18, 1.0],
      [102.3, 0.787]
    ],
    "bones": [
      [103.207, 0.994],
      [104.321, 1.007]
    ],
    "mire": [
      [105.447, 1.262],
      [106.83, 1.035]
    ],
    "spark": [
      [107.985, 0.45],
      [108.555, 0.45],
      [109.125, 0.45]
    ],
    "keg": [
      [109.695, 0.829],
      [110.643, 0.793],
      [111.556, 0.726]
    ],
    "torpedo": [
      [112.402, 0.765],
      [113.288, 0.889],
      [114.297, 1.05]
    ],
    "bark": [
      [115.467, 0.953],
      [116.54, 1.4]
    ],
    "lullaby": [
      [118.06, 2.6],
      [120.78, 2.6]
    ],
    "hush": [
      [123.5, 2.2],
      [125.82, 2.2]
    ],
    "bloom": [
      [128.14, 2.6],
      [130.86, 1.886]
    ],
    "volley": [
      [132.866, 0.914],
      [133.9, 1.103]
    ],
    "sea": [
      [135.124, 22.8]
    ]
  },
  "music": {
    "title": 88.23,
    "human": 145.6,
    "orc": 146.5,
    "battle": 86.9,
    "victory": 6.43,
    "defeat": 8.26,
    "sea": 144.86,
    "story": 71.6,
    "elf": 146.82
  },
  "story": {
    "h1_1": 6.06,
    "h1_3": 6.29,
    "h1_5": 7.97,
    "h2_1": 8.4,
    "h2_3": 3.74,
    "h3_5": 5.93,
    "h4_1": 6.44,
    "h4_6": 7.43,
    "h5_1": 6.95,
    "h5_6": 3.67,
    "o2_3": 3.87,
    "o4_2": 3.66,
    "o4_4": 3.87,
    "o4_7": 3.4,
    "h1_2": 6.08,
    "h1_4": 6.56,
    "h3_4": 5.41,
    "o4_6": 5.68,
    "h2_2": 5.61,
    "h2_4": 3.36,
    "h2_5": 10.46,
    "h3_1": 6.26,
    "h3_3": 4.56,
    "h4_5": 6.26,
    "h5_4": 4.06,
    "o5_2": 6.86,
    "h3_2": 5.46,
    "h4_2": 5.67,
    "h5_2": 5.05,
    "o1_1": 4.22,
    "o1_3": 5.36,
    "o1_5": 6.6,
    "o2_1": 5.17,
    "o2_4": 6.49,
    "o2_5": 6.48,
    "o3_1": 7.74,
    "o3_3": 1.1,
    "o4_1": 6.65,
    "o4_5": 4.5,
    "o5_6": 7.26,
    "h4_3": 9.34,
    "h4_4": 6.95,
    "h5_3": 7.29,
    "h5_5": 4.38,
    "o5_3": 5.82,
    "o5_5": 4.62,
    "o1_2": 3.26,
    "o1_4": 4.73,
    "o2_2": 5.68,
    "o3_2": 7.1,
    "o3_4": 5.66,
    "o3_5": 11.76,
    "o4_3": 2.36,
    "o5_1": 6.16,
    "o5_4": 6.78,
    "h1_brief": 22.51,
    "h2_brief": 21.37,
    "h3_brief": 18.69,
    "h4_brief": 21.8,
    "h5_brief": 23.66,
    "human_end": 22.14,
    "o1_brief": 22.16,
    "o2_brief": 18.57,
    "o3_brief": 18.15,
    "o4_brief": 23.83,
    "o5_brief": 19.43,
    "orc_end": 25.83,
    "l1_1": 8.17,
    "l1_3": 4.52,
    "l1_6": 7.27,
    "l3_3": 12.86,
    "l3_5": 3.6,
    "l1_2": 3.84,
    "l1_4": 4.92,
    "l1_5": 8.14,
    "l2_1": 9.62,
    "l2_6": 7.57,
    "l3_6": 8.5,
    "l2_2": 7.14,
    "l2_5": 6.75,
    "l3_4": 2.59,
    "l2_3": 3.04,
    "l2_4": 8.74,
    "l3_2": 6.99,
    "l3_7": 8.15,
    "l3_1": 5.3,
    "l3_8": 6.83,
    "l1_brief": 28.06,
    "l2_brief": 23.72,
    "l3_brief": 27.81,
    "loose_end": 26.15
  },
  "lands": {
    "winter": [0.25, 20.9],
    "wastes": [0.25, 20.9]
  },
  "animals": {
    "sheep": [
      [0.12, 0.988],
      [1.228, 1.193],
      [2.541, 0.869]
    ],
    "penguin": [
      [3.53, 0.337],
      [3.987, 0.408],
      [4.516, 0.456],
      [5.092, 0.468],
      [5.68, 0.425]
    ],
    "boar": [
      [6.225, 1.148],
      [7.493, 0.427],
      [8.04, 0.441],
      [8.6, 0.75]
    ]
  }
};
