// Every side speaks: whoever can be trained has recorded lines, and every sound the rules ask for exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AUDIO } from '../src/audio-manifest.js';
import { FACTIONS, PROJECTILES, SPELLS, UNITS } from '../src/config.js';

const CREW = ['tanker', 'transport', 'destroyer', 'battleship', 'diver'];
const file = (name) => existsSync(new URL(`../assets/audio/${name}.mp3`, import.meta.url));

test('every side has a voice for everybody, a herald and a tune', () => {
  for (const faction of Object.keys(FACTIONS)) {
    for (const type of Object.keys(UNITS)) {
      if (type === 'bones') continue; // conjured, and too brittle for words
      const speaker = `${faction}_${CREW.includes(type) ? 'sailor' : type}`;
      const lines = AUDIO.voices[speaker];
      assert.ok(lines && file(`voice_${speaker}`), speaker);
      for (const category of ['select', 'ack', 'attack', 'annoyed']) assert.ok(lines[category]?.length, `${speaker} ${category}`);
    }
    const herald = AUDIO.voices[`${faction}_herald`];
    for (const cue of ['start', 'townAttacked', 'troopsAttacked', 'built', 'researched', 'needGold', 'needWood', 'needFood', 'needOil', 'mineEmpty', 'rigEmpty', 'victory', 'defeat', 'wave', 'flood']) {
      assert.ok(herald[cue]?.length, `${faction} herald: ${cue}`);
    }
    assert.ok(AUDIO.music[faction] > 60 && file(`music_${faction}`), `${faction} music`);
  }
});

test('shots and spells have a sound', () => {
  const aliases = ['bolt', 'burst', 'complete']; // see ALIAS in src/audio.js
  for (const { sound } of Object.values(PROJECTILES)) assert.ok(AUDIO.effects[sound] || aliases.includes(sound), sound);
  for (const id of Object.keys(SPELLS)) assert.ok(AUDIO.effects[SPELLS[id].sound || id], id);
});
