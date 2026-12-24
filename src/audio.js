// Sound: recorded effects, unit voices, a herald and music, mixed with the Web
// Audio API. The recordings live in assets/audio (made by tools/audio/cut.py);
// anything not loaded yet, or missing, falls back to the synthesized sounds in
// synth.js.

import { AUDIO } from './audio-manifest.js';
import { Synth } from './synth.js';
import { loadBytes, mediaUrl } from './embedded.js';

const DIR = 'assets/audio/';
const MASTER = 0.8;
const DEFAULT_VOLUME = { effects: 0.8, voices: 0.9, music: 0.5 };

// Shortest time between two plays of one sound, in milliseconds.
const MIN_GAP = { chop: 90, hit: 60, bow: 70, axe: 70, hitBuilding: 90, death: 80, cannon: 80, burst: 70, splash: 90, fire: 90, board: 120, alert: 4000 };

// Game sounds that reuse a recording at another pitch or level.
const ALIAS = {
  bolt: { use: 'bow', rate: 0.72, gain: 1.1 },
  burst: { use: 'collapse', rate: 1.7, gain: 0.45 },
  complete: { use: 'build', rate: 1.1, gain: 0.7 },
};

// All ship crews share a voice; everyone else speaks for themselves.
const CREWS = { tanker: 'sailor', transport: 'sailor', destroyer: 'sailor', battleship: 'sailor', diver: 'sailor' };
const COMMON = ['herald', 'peasant', 'footman', 'archer', 'knight'];
const speakerOf = (faction, type) => `${faction}_${CREWS[type] || type}`;
const STORY = 3; // how much a line of the story matters, next to unit chatter (1) and heralds (2)

const ANNOYED_AFTER = 4; // clicks on the same unit
const ANNOYED_WITHIN = 3000; // ms between those clicks
const MUSIC_FADE = 2.5; // seconds

const pick = (list, not) => {
  if (!list || !list.length) return null;
  if (list.length === 1) return list[0];
  let x;
  do x = list[Math.floor(Math.random() * list.length)];
  while (x === not);
  return x;
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = { ...DEFAULT_VOLUME };
    this.last = {};
    this.buffers = new Map(); // file name -> AudioBuffer, or null while loading
    this.loads = new Map(); // file name -> when it is done
    this.speaking = null; // { source, gain, priority, until }
    this.lastLine = new Map();
    this.clicks = { id: 0, count: 0, time: 0 };
    this.around = null; // the ambience playing
    this.surroundings = null; // the one wanted
    this.telling = null; // the line of the story being told
    this.track = null;
    this.playing = [];
    try {
      this.muted = localStorage.getItem('ironvale.muted') === '1';
      const v = JSON.parse(localStorage.getItem('ironvale.volume') || '{}');
      for (const k of Object.keys(DEFAULT_VOLUME)) if (v[k] >= 0 && v[k] <= 1) this.volume[k] = v[k];
    } catch {
      // Storage may be unavailable (private mode); the defaults stay.
    }
  }

  /** Browsers only allow sound after a click or key press; call this from one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    this.master.connect(limiter).connect(ctx.destination);
    this.bus = {};
    for (const k of Object.keys(DEFAULT_VOLUME)) {
      this.bus[k] = ctx.createGain();
      this.bus[k].gain.value = this.volume[k];
      this.bus[k].connect(this.master);
    }
    // Voices push the music down a little so they stay clear.
    this.duck = ctx.createGain();
    this.duck.connect(this.bus.music);
    const quiet = ctx.createGain();
    quiet.gain.value = 0.45;
    quiet.connect(this.bus.effects);
    this.synth = new Synth(ctx, quiet);
    this.load('effects').then(() => this.ambience(this.surroundings));
    if (this.wanted) this.loadVoices(this.wanted.faction, this.wanted.types);
    if (this.track) this.startTrack(this.track);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : MASTER;
    this.store('ironvale.muted', m ? '1' : '0');
  }

  /** `kind` is effects, voices or music; `v` runs from 0 to 1. */
  setVolume(kind, v) {
    this.volume[kind] = v;
    if (this.bus) this.bus[kind].gain.value = v;
    this.store('ironvale.volume', JSON.stringify(this.volume));
  }

  store(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The setting simply won't persist.
    }
  }

  // ---- loading -----------------------------------------------------------

  load(name) {
    if (!this.ctx) return Promise.resolve();
    if (!this.loads.has(name) || !this.buffers.has(name)) this.loads.set(name, this.fetch(name));
    return this.loads.get(name);
  }

  async fetch(name) {
    this.buffers.set(name, null);
    try {
      const buffer = await this.ctx.decodeAudioData(await loadBytes(`${DIR}${name}.mp3`));
      if (this.buffers.has(name)) this.buffers.set(name, buffer);
    } catch (err) {
      console.warn(`Could not load ${name}.mp3.`, err);
    }
  }

  /** Gets a faction's everyday voices ready, and those of the unit types listed. */
  loadVoices(faction, types = []) {
    this.wanted = { faction, types };
    if (!this.ctx) return;
    for (const type of [...COMMON, ...types]) {
      const speaker = speakerOf(faction, type);
      if (AUDIO.voices[speaker]) this.load(`voice_${speaker}`);
    }
  }

  // ---- effects -----------------------------------------------------------

  play(name, volume = 1) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - (this.last[name] ?? -Infinity) < (MIN_GAP[name] ?? 40)) return;
    this.last[name] = now;
    const alias = ALIAS[name];
    const animal = AUDIO.animals[name];
    const takes = animal || AUDIO.effects[alias ? alias.use : name];
    const buffer = this.buffers.get(animal ? 'animals' : 'effects');
    if (!takes || !buffer) {
      this.synth.play(name, volume);
      return;
    }
    const [start, length] = pick(takes, this.lastLine.get(name));
    // A slightly different pitch every time keeps repeated sounds from droning.
    const rate = (alias ? alias.rate : 1) * (0.94 + Math.random() * 0.12);
    this.start(buffer, start, length, this.bus.effects, volume * (alias ? alias.gain : 1), rate);
  }

  start(buffer, offset, length, out, volume, rate = 1) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(out);
    if (length === undefined) source.start(0, offset);
    else source.start(0, offset, length);
    return { source, gain };
  }

  // ---- voices ------------------------------------------------------------

  /**
   * Says a random line. Higher priority interrupts lower; equal priority
   * interrupts only when `cut` is set. Returns whether a line was played.
   */
  say(speaker, category, { priority = 1, cut = false, volume = 1 } = {}) {
    const lines = AUDIO.voices[speaker]?.[category];
    if (!this.ctx || !lines) return false;
    if (this.muted) return true;
    const buffer = this.buffers.get(`voice_${speaker}`);
    if (!buffer) {
      this.load(`voice_${speaker}`);
      return false;
    }
    const now = this.ctx.currentTime;
    const busy = this.speaking && this.speaking.until > now;
    if (busy && (this.speaking.priority > priority || (this.speaking.priority === priority && !cut))) return true;
    if (busy) this.hush();
    const key = `${speaker}.${category}`;
    const line = pick(lines, this.lastLine.get(key));
    this.lastLine.set(key, line);
    const voice = this.start(buffer, line[0], line[1], this.bus.voices, volume);
    this.speaking = { ...voice, priority, until: now + line[1], speaker, category, words: line[2] };
    this.lowerMusic(0.55, line[1]);
    return true;
  }

  // Cuts off whoever is speaking.
  hush() {
    const now = this.ctx.currentTime;
    this.speaking.gain.gain.setTargetAtTime(0, now, 0.015);
    this.speaking.source.stop(now + 0.08);
    this.speaking.until = 0;
  }

  lowerMusic(level, seconds) {
    const now = this.ctx.currentTime;
    this.duck.gain.cancelScheduledValues(now);
    this.duck.gain.setTargetAtTime(level, now, 0.05);
    this.duck.gain.setTargetAtTime(1, now + seconds, 0.4);
  }

  // ---- the story -----------------------------------------------------------

  /** How long the recording of a campaign line lasts, or 0 if there is none. */
  storyLength(line) {
    return AUDIO.story[line] || 0;
  }

  /** Gets the recordings of these lines ready and forgets the ones before them. */
  loadStory(lines) {
    const names = lines.filter((l) => AUDIO.story[l]).map((l) => `story/${l}`);
    for (const name of [...this.buffers.keys()]) if (name.startsWith('story/') && !names.includes(name)) this.buffers.delete(name);
    for (const name of names) this.load(name);
  }

  /** Plays a line of the campaign over everything else, as soon as it is loaded. */
  async tell(line) {
    const name = `story/${line}`;
    this.telling = line;
    if (!this.ctx || !AUDIO.story[line]) return;
    await this.load(name);
    const buffer = this.buffers.get(name);
    if (!buffer || this.telling !== line || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.speaking?.until > now) this.hush();
    const voice = this.start(buffer, 0, undefined, this.bus.voices, 1);
    this.speaking = { ...voice, priority: STORY, until: now + buffer.duration, speaker: 'story', category: line };
    this.lowerMusic(0.4, buffer.duration);
  }

  stopTelling() {
    this.telling = null;
    if (!this.ctx || this.speaking?.priority !== STORY || this.speaking.until <= this.ctx.currentTime) return;
    this.hush();
    this.lowerMusic(1, 0);
  }

  /** A unit was selected: a greeting, or a complaint if it is poked a lot. */
  selected(unit) {
    const now = performance.now();
    const c = this.clicks;
    const again = c.id === unit.id && now - c.time < ANNOYED_WITHIN;
    this.clicks = { id: unit.id, count: again ? c.count + 1 : 1, time: now };
    const annoyed = this.clicks.count > ANNOYED_AFTER;
    if (!this.say(speakerOf(unit.faction, unit.type), annoyed ? 'annoyed' : 'select', { cut: !annoyed })) this.play('select');
  }

  /** A unit was given an order; `attack` picks the battle cries. */
  ordered(unit, attack = false) {
    if (!this.say(speakerOf(unit.faction, unit.type), attack ? 'attack' : 'ack', { cut: true })) this.play('ack');
  }

  /** A hero is about to use an ability. */
  casts(hero) {
    this.say(speakerOf(hero.faction, hero.type), 'cast', { cut: true });
  }

  /** A unit has finished its training. */
  trained(unit) {
    if (!this.say(speakerOf(unit.faction, unit.type), 'ready', { volume: 0.9 })) this.play('ready', 0.5);
  }

  /** The herald announces something to the player. */
  herald(faction, category) {
    return this.say(`${faction}_herald`, category, { priority: 2 });
  }

  /** The quiet sound of the surroundings while a game runs: 'meadow', 'sea', a season with one of its own, or null. */
  async ambience(name) {
    this.surroundings = name;
    if (!this.ctx) return;
    if (name) this.load('animals');
    if (this.around && this.around.name !== name) {
      this.around.source.stop();
      this.around = null;
    }
    if (!name || this.around) return;
    const own = AUDIO.lands[name];
    const file = own ? `land_${name}` : 'effects';
    if (own) await this.load(file);
    const buffer = this.buffers.get(file);
    if (!buffer || this.around || this.surroundings !== name) return;
    const [start, length] = own || AUDIO.effects[name][0];
    this.around = { name, ...this.start(buffer, start, undefined, this.bus.effects, 0.16) };
    Object.assign(this.around.source, { loop: true, loopStart: start, loopEnd: start + length });
  }

  // ---- music -------------------------------------------------------------

  /** Switches the music: 'title', 'human', 'orc', 'sea', 'story', 'battle' or null for none. */
  music(track) {
    if (track === this.track) return;
    this.track = track;
    if (!this.ctx) return;
    for (const p of this.playing) this.fadeOut(p, track === 'battle' ? 0.8 : MUSIC_FADE);
    this.playing = [];
    if (track) this.startTrack(track);
  }

  /** A short piece played once (victory or defeat) after stopping the music. */
  sting(name) {
    this.music(null);
    if (!this.ctx) return;
    this.startTrack(name, false).then((ok) => ok || this.play(name));
  }

  fadeOut(p, seconds) {
    clearTimeout(p.timer);
    const now = this.ctx.currentTime;
    p.gain.gain.cancelScheduledValues(now);
    p.gain.gain.setTargetAtTime(0, now, seconds / 3);
    setTimeout(() => p.el.pause(), seconds * 1500);
  }

  async startTrack(name, loop = true) {
    const length = AUDIO.music[name];
    if (!length) return false;
    const el = document.createElement('audio');
    const p = { name, el, gain: this.ctx.createGain(), timer: 0 };
    this.playing.push(p);
    this.ctx.createMediaElementSource(el).connect(p.gain).connect(this.duck);
    try {
      el.src = await mediaUrl(`${DIR}music_${name}.mp3`, 'audio/mpeg');
      if (!this.playing.includes(p)) return true; // replaced while loading
      await el.play();
    } catch (err) {
      // An interrupted play() is normal when the track changes quickly.
      if (err.name !== 'AbortError') console.warn(`Could not play the ${name} music.`, err);
      this.playing = this.playing.filter((x) => x !== p);
      return false;
    }
    const now = this.ctx.currentTime;
    p.gain.gain.setValueAtTime(loop ? 0 : 1, now);
    p.gain.gain.setTargetAtTime(1, now, 0.5);
    if (loop) this.watch(p, length);
    return true;
  }

  // Starts the next round as the current one ends, so the loop has no gap.
  watch(p, length) {
    const left = length - p.el.currentTime;
    p.timer = setTimeout(
      () => {
        if (!this.playing.includes(p)) return;
        if (length - p.el.currentTime > MUSIC_FADE + 0.5) return this.watch(p, length);
        this.playing = this.playing.filter((x) => x !== p);
        this.fadeOut(p, MUSIC_FADE);
        this.startTrack(p.name);
      },
      Math.max(200, (left - MUSIC_FADE) * 1000),
    );
  }
}
