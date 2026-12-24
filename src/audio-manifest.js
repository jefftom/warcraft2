// Written by tools/audio/cut.py. Times are seconds into each file:
// voices.<speaker>.<category> = [start, duration, words], effects.<name> = [start, duration].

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
    ]
  },
  "music": {
    "title": 88.23,
    "human": 145.6,
    "orc": 146.5,
    "battle": 86.9,
    "victory": 6.43,
    "defeat": 8.26
  }
};
