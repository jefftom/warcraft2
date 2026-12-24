// The words of the campaign: briefings, conversations and endings. The maps are
// in humans.js and orcs.js. Every line has a name, which is also the name of its
// recording (see tools/audio/story.py), so a changed line has to be recorded again.

/** line name -> [who says it, what they say] */
export const LINES = {
  // ---- The Shore Guard ------------------------------------------------------
  h1_1: ['thorne', 'Smoke over Pebble Cove. Shields up, everyone. We walk in together, and we walk out together.'],
  h1_2: ['peasant', "Marshal! Orcs came out of the sea on rafts! They didn't want our gold. They took the soup!"],
  h1_3: ['thorne', 'The soup. All right. Get your people back to work. We need a barracks, and we need it before supper.'],
  h1_4: ['footman', 'Found their camp, Marshal. North, past the woods. Tents, rafts, and a great deal of wet washing.'],
  h1_5: ['thorne', "They ran for their rafts instead of fighting. Raiders don't bring washing. Raiders don't bring cradles. Something is wrong out there."],

  h2_1: ['thorne', 'The orcs came from the west, over open water. I need someone who knows those currents. Sadly, I know just the person.'],
  h2_2: ['wren', 'Edmund Thorne! Did you bring my hat? No? Then did you at least bring a boat?'],
  h2_3: ['thorne', "Captain Halloway. You're under arrest. You're also hired."],
  h2_4: ['wren', 'There are orcs between me and my breakfast. Shall we?'],
  h2_5: ['wren', "Here's something for free. I've sailed west for twenty years, and last week three islands weren't there. Not burned. Not taken. Just... sea."],

  h3_1: ['wren', 'That black stuff on the water is oil. Put a platform on it, send out a tanker, and we can build ships that shoot.'],
  h3_2: ['gorra', 'Little ships! Go home! We are only passing through, and there are a great many of us!'],
  h3_3: ['wren', "She sounds tired, doesn't she? Right. Guns."],
  h3_4: ['footman', "Their yards are burning, Marshal. There was a sea chart in the harbour hut. It's one of ours."],
  h3_5: ['thorne', "This is the Lord Regent's own seal. He sold the orcs this chart. He sent them to our door."],

  h4_1: ['thorne', 'The whole clan is on Hollow Isle. We land on the south beach, we take the hill, and then I want answers.'],
  h4_2: ['gorra', 'Stop! Stop hitting! Look behind you, you tin-headed goose! Look at the water!'],
  h4_3: ['regent', "Marshal Thorne. Splendid work. You've gathered all of them on one small island. And yourself, which saves me a trip."],
  h4_4: ['regent', 'Everything was in its box once. One bell, one wave, and it will all be tidy again.'],
  h4_5: ['wren', "He's ringing it! He's really ringing it! Everyone to the ships! Orcs too, I'm not fussy!"],
  h4_6: ['thorne', "Hollow Isle is gone. That makes four. Warlord, I owe you an apology. And he owes us an island."],

  h5_1: ['thorne', 'There it is. The Tidebell. It rings every few minutes, and every time it does, our island gets smaller.'],
  h5_2: ['gorra', 'My longships take the north. You take the south. First one to the bell gets to break it.'],
  h5_3: ['regent', 'Do you know how many pieces there are out there, Marshal? Tiny, loose pieces, everywhere. Somebody has to put them away.'],
  h5_4: ['wren', 'Here it comes again! Off the beach! Off the beach!'],
  h5_5: ['regent', 'No! Not the bell! It took me thirty years to find all the parts!'],
  h5_6: ['thorne', 'Leave it where it fell. And leave the lid off. We live here.'],

  // ---- The Drowned Clans ------------------------------------------------------
  o1_1: ['gorra', "Up! Everybody up! That's not the tide. The tide knocks first."],
  o1_2: ['peon', "Chief, it's got my hut! It's got my other hut!"],
  o1_3: ['gorra', "Grey soldiers on the causeway. Not ours. Not the king's blue, either. Move them."],
  o1_4: ['peon', 'Rafts, chief! Room for six on each! Seven, if somebody holds the hog!'],
  o1_5: ['gorra', 'Count them. Then count them again. We find new ground. And after that, we find whoever did this.'],

  o2_1: ['gorra', 'Dry land. Pitch the tents, feed the hogs, and touch nothing that belongs to the blue ones.'],
  o2_2: ['peon', 'Chief? When you say touch... I may have borrowed some soup.'],
  o2_3: ['thorne', 'This is the Shore Guard! Put down the soup and leave this coast!'],
  o2_4: ['gorra', 'So much for neighbours. Hold them off. We only need enough for the crossing, and then they can have their beach back.'],
  o2_5: ['gorra', 'Rafts are full. West is water, east is soldiers. We go north. Old Mog will know what rings a sea.'],

  o3_1: ['gorra', 'Grey sails, grey walls, grey faces. They keep Old Mog on that rock. We are going to ask for him back. Loudly.'],
  o3_2: ['mog', "Gorra! About time! I've been talking to that cloud for a month, and it has only just started listening!"],
  o3_3: ['gorra', 'Can you walk, old man?'],
  o3_4: ['mog', 'Walk, run and thunder. Point me at a grey one.'],
  o3_5: ['mog', 'It was the Tidebell. The grey lord found it and put it back together. One ring, one island. He has a list, Gorra. We were only the first line.'],

  o4_1: ['gorra', 'The blue wall stands between us and the grey harbour. Bring the lobbers. Break stones, not people, if you can manage it.'],
  o4_2: ['thorne', 'You again! This wall has stood for two hundred years!'],
  o4_3: ['mog', 'Two hundred and none, by the look of it.'],
  o4_4: ['thorne', "Enough! You could have finished me just now. Why didn't you?"],
  o4_5: ['gorra', 'Because you are in the wrong war, tin man. So were we.'],
  o4_6: ['footman', "Marshal! Grey banners on the east road! They're not here to help! They're shooting at everyone!"],
  o4_7: ['thorne', "Shore Guard! New orders. We're with the orcs."],

  o5_1: ['mog', "Don't break it! A bell that can call the sea can send it home. Get me up there. I'll have a word."],
  o5_2: ['wren', "Captain Halloway, Shore Guard fleet, more or less. We'll keep the big ships busy. Try not to sink me by mistake."],
  o5_3: ['regent', 'Orcs at the gate and smugglers in the harbour. This is precisely the sort of thing I am trying to put away.'],
  o5_4: ['mog', "Hello, big fellow. Nobody ever asked you nicely, did they? There. Listen."],
  o5_5: ['regent', "The water. It's going the wrong way. Make it stop. Make it stop!"],
  o5_6: ['gorra', 'Look at that. Hills. Our hills, dripping wet and covered in fish. Home.'],

  // ---- Loose Pieces ------------------------------------------------------------
  l1_1: ['wren', 'The grey clerks took nine of my people to dig stone for them. I am here to take them back, and I have brought a small amount of powder.'],
  l1_2: ['footman', 'Road is blocked, Captain. Solid rock, all the way up.'],
  l1_3: ['wren', "That isn't a blocked road, Sergeant. That's a door. We just have to knock."],
  l1_4: ['peasant', 'Captain Halloway! We knew it was you! Nobody else knocks like that!'],
  l1_5: ['peasant', "They have us cutting curved stones, Captain. Big ones, hundreds of them. They all fit together, and I think it's a lid."],
  l1_6: ['wren', 'A lid. For what? Oh. Oh, no. Everyone into the boats, and somebody wake the Marshal.'],

  l2_1: ['mog', "Stone, by the shipload, going north. He couldn't put us back in the Box, so now he wants to close it over our heads."],
  l2_2: ['gorra', "Longships won't get near those barges. So we go under. Everybody onto your fish, and hold your breath when I say so."],
  l2_3: ['peon', 'Chief? Mine is looking at me.'],
  l2_4: ['regent', 'Another barge gone. No storm, no sails, only bubbles. Send eagles with the next convoy, and count everything twice.'],
  l2_5: ['gorra', 'Birds. They can see us right down to the sand. Bite once, then swim, and never wait to see if it hurt.'],
  l2_6: ['mog', 'That was the last of it. The sea says thank you. It also says he has half a lid already, and that we should hurry.'],

  l3_1: ['thorne', "Look up. That dark edge across the sky isn't weather. That's a lid."],
  l3_2: ['regent', 'I could not put the pieces away. Very well. I shall simply close the Box, and have some quiet.'],
  l3_3: ['wren', "It hangs on three hinges, and each one is cast in its own foundry. One behind the rocks, one out at sea, and one right under his window. No foundries, no hinges. No hinges, no lid."],
  l3_4: ['gorra', 'Tin man! Leave some of it for us!'],
  l3_5: ['wren', "One hinge gone! Just listen to it creak!"],
  l3_6: ['mog', 'Two! It flaps like a shutter in a storm. Do you feel that wind, Marshal? That one is mine.'],
  l3_7: ['regent', 'Stop. Please. It is so loud out here. There are so many of you, and no two of you match.'],
  l3_8: ['thorne', "No. We don't. Come down from there, Cassius, before it falls on you. Somebody bring this man some soup."],
};

/**
 * The three stories. A mission's briefing and a campaign's ending are read by the
 * narrator; their recordings are called <id>_brief and <campaign>_end.
 */
export const CAMPAIGNS = {
  human: {
    name: 'The Shore Guard',
    about: 'Marshal Edmund Thorne guards a quiet coast, until the sea starts sending him visitors.',
    end: 'With the bell broken, the sea lay down and went to sleep. The Shore Guard kept its wall, and the orcs built their huts right up against the other side of it. There were complaints about the hogs. There were complaints about the soup. And every evening, on the beach at Pebble Cove, two old soldiers sat side by side and watched the tide come in. It always knocked first.',
    missions: [
      {
        id: 'h1',
        title: 'Smoke over Pebble Cove',
        brief: 'Long ago, everything came out of the Box, and nobody has ever managed to put it all back. So the world is full of islands, and the islands are full of people. On the quietest shore of them all stands the Shore Guard, under Marshal Edmund Thorne. Nothing has happened here for eleven years. This morning, there is smoke over Pebble Cove.',
        goals: ['Reach the village of Pebble Cove', 'Drive out the raiders', 'Marshal Thorne must survive'],
      },
      {
        id: 'h2',
        title: 'The Smuggler of Gull Rock',
        brief: "The raiders have gone back to sea, and the Shore Guard owns no ships. It does know a sailor. Captain Wren Halloway has carried more tea, lace and trouble across these waters than anyone alive, which is why the Lord Regent had her put on Gull Rock without a boat. The orcs have found Gull Rock too. Build a shipyard, and fetch her before they do.",
        goals: ['Build a Shipyard and a Ferry', 'Find Captain Halloway on Gull Rock', 'Bring her back to the mainland', 'Both heroes must survive'],
      },
      {
        id: 'h3',
        title: 'Black Water',
        brief: 'The orcs have built two harbours in the Tar Islets, and from there their longships can reach any beach in the kingdom. The Shore Guard needs a fleet, and a fleet needs oil. Captain Halloway has found some. She has also found that she rather likes giving orders. Build your harbour, take the black water, and burn theirs.',
        goals: ['Build an Oil Platform', 'Destroy every Keel Yard', 'Captain Halloway must survive'],
      },
      {
        id: 'h4',
        title: 'Hollow Isle',
        brief: 'Every orc raft has gone to one place: Hollow Isle, a green hill in the middle of nowhere, with room for one last stand. The Lord Regent has sent his congratulations, and a promise that his own grey fleet is right behind you. Marshal Thorne reads the letter twice. Then he folds it very small, and orders the boats.',
        goals: ['Land on Hollow Isle', 'Break the orc camp', 'Both heroes must survive'],
      },
      {
        id: 'h5',
        title: "The Regent's Bell",
        brief: "On the Iron Isle, behind grey walls, hangs the Tidebell. It was made to put the whole world away: one ring, one wave, one island back in the Box. The Lord Regent has spent thirty years collecting its parts, and he has a great deal of tidying to do. For the first time in history, blue sails and orc sails are going the same way. There may not be a second time.",
        goals: ['Destroy the Tidebell', 'Both heroes must survive'],
      },
    ],
  },
  orc: {
    name: 'The Drowned Clans',
    about: 'Warlord Gorra Splitoak wakes up one morning, and the sea is in her kitchen.',
    end: "The water went home, and the hills came up behind it, one by one, dripping. It took the clans a year to get the fish out of everything. Nobody ever saw the Lord Regent again, though now and then something grey and very tidy washes up on the sand. Old Mog hung the bell in a tree. On clear nights he goes out and asks the sea how it's doing. And the sea, which had never been asked before, tells him.",
    missions: [
      {
        id: 'o1',
        title: 'The Morning the Sea Stood Up',
        brief: 'The clans of Split Oak Island have hogs, huts, and no quarrel with anyone they can remember. Their warlord is Gorra Splitoak, who has not needed her axe in years and uses it for firewood. This morning, long before sunrise, a bell rang somewhere far out on the water. One single note. And then the sea stood up.',
        goals: ['Get Warlord Splitoak to the rafts in the east', 'Bring at least six Peons', 'Keep ahead of the water'],
      },
      {
        id: 'o2',
        title: 'Hungry Shore',
        brief: 'Nine days on the rafts. The hogs are seasick, the water barrels are empty, and the first dry land in sight has a flag on it, a blue one. Gorra wants no war. She wants gold for sailcloth, timber for keels, and a week of quiet. She is going to get the gold and the timber.',
        goals: ['Collect 2000 gold and 1000 lumber for the crossing', 'Warlord Splitoak must survive'],
      },
      {
        id: 'o3',
        title: 'The Storm-Caller',
        brief: "If anyone knows what makes a sea stand up, it is Old Mog, who has been arguing with the weather for seventy years and has won twice. But Mog is a prisoner. Grey soldiers took him the week before the wave came, and they keep him on a rock with walls around it. Which makes Gorra wonder what they didn't want him to say.",
        goals: ['Build a fleet and land on the prison island', 'Free Old Mog', 'Both heroes must survive'],
      },
      {
        id: 'o4',
        title: "The Marshal's Wall",
        brief: "The grey lord's harbour lies at the end of the Long Shore, and the only road runs through a wall. On the wall stands Marshal Thorne of the Shore Guard, who believes that the orcs drowned four islands. Somebody has told him so. Gorra has rock lobbers, a storm-caller and very little patience left. She would still rather talk. First, though, she has to get the Marshal's attention.",
        goals: ['Break through the wall', 'Defeat Marshal Thorne, but do not kill him', 'Both heroes must survive'],
      },
      {
        id: 'o5',
        title: 'One Bell, Two Banners',
        brief: 'The Iron Isle has the highest walls, the biggest ships and the tidiest flower beds on the Shallow Sea. In the middle of it hangs the Tidebell. The Marshal wants it broken. Old Mog wants a word with it first. Orcs and Shore Guard have agreed on exactly one thing: the grey lord is not going to ring it again.',
        goals: ['Bring Old Mog to the Tidebell', 'Both heroes must survive'],
      },
    ],
  },
  loose: {
    name: 'Loose Pieces',
    about: 'A short tale for afterwards. Captain Halloway counts her people every evening, and tonight the number is wrong.',
    end: "The lid came down in the sea, upside down, and floated. It makes a very good harbour. The Marshal lights the lamps on it, the clans keep their fish in it, and Captain Halloway says that she has never once used it for smuggling. They gave the Lord Regent a box of his own, a small one, with six pieces in it, all different. He takes them out every morning. And every evening he looks at them for a long time, and leaves them where they are.",
    missions: [
      {
        id: 'l1',
        title: 'A Small Amount of Powder',
        brief: 'Some say the bell was broken. Some say it was only asked nicely. Either way, the sea went back to bed, and that should have been the end of it. But for a week now, clerks in grey have been seen along the coast with their long lists, and wherever they go, somebody is missing at supper. Behind Tinder Ridge, stone is being cut by day and by night. Captain Wren Halloway has packed lightly: a few friends, and three kegs.',
        goals: ['Open a way through Tinder Ridge', 'Free the diggers in the quarry', 'Bring at least six of them back to the boats', 'Captain Halloway must survive'],
      },
      {
        id: 'l2',
        title: 'What Moves Below',
        brief: "The stone leaves the coast in wide grey barges, six convoys of them, bound for a place that is on no chart. Warlord Gorra would like that to stop. But there are frigates beside the barges, and towers on the skerries, and no longship would last an hour out there. Then again, the clans have been under water once already, and some of them rather took to it. They have saddled the fish.",
        goals: ['Sink the stone barges of six convoys', 'Let no more than five of them reach the Works'],
      },
      {
        id: 'l3',
        title: 'The Lid',
        brief: "At the end of the world stand the Works, and over the Works hangs half a lid. When it is finished, the Lord Regent is going to close it. There will be no more tides, no more weather and no more visitors, only a clean, dark quiet. He has not asked anybody else. So the Marshal has lit every lamp along the coast, the clans have come down from their hills, and Captain Halloway has brought what she calls a medium amount of powder.",
        goals: ['Destroy the three grey Foundries before the lid is finished', 'Both heroes must survive'],
      },
    ],
  },
};

/** The trigger action in which a line is spoken. */
export const talk = (id, to = 'all') => ['talk', { to, who: LINES[id][0], text: LINES[id][1], clip: id }];

/** Finds a mission by its id: { campaign, index, mission }. */
export function findMission(id) {
  for (const [campaign, c] of Object.entries(CAMPAIGNS)) {
    const index = c.missions.findIndex((m) => m.id === id);
    if (index >= 0) return { campaign, index, mission: c.missions[index] };
  }
  return null;
}
