// Tiny synthesized sound effects using the Web Audio API. They play until the
// recorded sounds have loaded, or instead of them if they can't be loaded.

export class Synth {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.master = out;
    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  tone(freq, dur, { type = 'square', vol = 0.3, slide = 0, delay = 0 } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, { vol = 0.3, freq = 1200, q = 1, delay = 0, type = 'bandpass' } = {}) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuffer;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  play(name, v = 1) {
    switch (name) {
      case 'catapult':
        this.noise(0.12, { vol: 0.3 * v, freq: 500, q: 1.5 });
        this.noise(0.4, { vol: 0.12 * v, freq: 900, q: 1, delay: 0.08 });
        break;
      case 'fire':
        this.noise(0.45, { vol: 0.25 * v, freq: 500, q: 0.6, type: 'lowpass' });
        break;
      case 'shot':
        this.noise(0.1, { vol: 0.4 * v, freq: 1800, q: 0.7 });
        break;
      case 'splash':
      case 'board':
        this.noise(name === 'board' ? 0.1 : 0.35, { vol: 0.22 * v, freq: name === 'board' ? 400 : 1400, q: 0.8 });
        break;
      case 'sink':
      case 'flood':
        this.noise(0.5, { vol: 0.35 * v, freq: 350, q: 0.6, type: 'lowpass' });
        this.noise(0.5, { vol: 0.25 * v, freq: 220, q: 0.6, type: 'lowpass', delay: 0.35 });
        break;
      case 'powder':
      case 'storm':
        this.noise(0.5, { vol: 0.5 * v, freq: 400, q: 0.5, type: 'lowpass' });
        this.tone(70, 0.5, { type: 'sine', vol: 0.3 * v, slide: -30 });
        break;
      case 'keg':
        this.noise(0.18, { vol: 0.12 * v, freq: 5200, q: 1.5 });
        this.noise(0.9, { vol: 0.6 * v, freq: 300, q: 0.5, type: 'lowpass', delay: 0.12 });
        this.tone(60, 0.7, { type: 'sine', vol: 0.4 * v, slide: -28, delay: 0.12 });
        for (let i = 0; i < 5; i++) this.noise(0.07, { vol: 0.16 * v, freq: 700 + ((i * 310) % 900), q: 2, delay: 0.6 + i * 0.13 });
        break;
      case 'torpedo':
        this.tone(190, 0.1, { type: 'square', vol: 0.09 * v, slide: -70 });
        for (let i = 0; i < 5; i++) this.tone(420 + ((i * 230) % 500), 0.07, { type: 'sine', vol: 0.1 * v, slide: 260, delay: 0.06 + i * 0.06 });
        this.noise(0.5, { vol: 0.14 * v, freq: 900, q: 0.8, delay: 0.1 });
        break;
      case 'guard':
        this.tone(880, 0.3, { type: 'triangle', vol: 0.15 * v });
        this.tone(1320, 0.4, { type: 'triangle', vol: 0.12 * v, delay: 0.06 });
        break;
      case 'warcry':
        this.tone(160, 0.5, { type: 'sawtooth', vol: 0.16 * v, slide: -50 });
        break;
      case 'mend':
        [784, 988, 1319].forEach((f, i) => this.tone(f, 0.4, { type: 'sine', vol: 0.13 * v, delay: i * 0.08 }));
        break;
      case 'duck':
        this.noise(0.12, { vol: 0.25 * v, freq: 700, q: 0.8 });
        this.tone(620, 0.12, { type: 'sawtooth', vol: 0.1 * v, slide: 380, delay: 0.12 });
        this.tone(1000, 0.14, { type: 'sawtooth', vol: 0.08 * v, slide: -450, delay: 0.24 });
        break;
      case 'sheep':
        for (let i = 0; i < 5; i++) this.tone(i % 2 ? 430 : 480, 0.1, { type: 'sawtooth', vol: 0.09 * v, slide: -30, delay: i * 0.075 });
        break;
      case 'penguin':
        [520, 610, 540].forEach((f, i) => this.tone(f, 0.11, { type: 'square', vol: 0.05 * v, slide: 160, delay: i * 0.12 }));
        break;
      case 'boar':
        [0, 0.16, 0.27].forEach((delay, i) => {
          this.tone(95 + i * 18, 0.12, { type: 'sawtooth', vol: 0.16 * v, slide: 40, delay });
          this.noise(0.1, { vol: 0.14 * v, freq: 420, q: 1.4, delay });
        });
        break;
      case 'lightfall':
        this.tone(500, 0.35, { type: 'triangle', vol: 0.14 * v, slide: 1300 });
        this.noise(0.5, { vol: 0.35 * v, freq: 2200, q: 0.5, delay: 0.3 });
        break;
      case 'frenzy':
        for (let i = 0; i < 6; i++) this.noise(0.06, { vol: 0.22 * v, freq: 3200, q: 2, delay: i * (0.12 - i * 0.008) });
        break;
      case 'bones':
        this.noise(0.25, { vol: 0.3 * v, freq: 300, q: 0.7, type: 'lowpass' });
        for (let i = 0; i < 5; i++) this.tone(700 + ((i * 370) % 900), 0.05, { type: 'triangle', vol: 0.14 * v, delay: 0.2 + i * 0.07 });
        break;
      case 'mire':
        for (let i = 0; i < 4; i++) this.tone(140 + i * 25, 0.18, { type: 'sine', vol: 0.22 * v, slide: 130, delay: i * 0.17 });
        break;
      case 'spark':
        this.tone(1700, 0.09, { type: 'triangle', vol: 0.07 * v, slide: -700 });
        break;
      case 'bell':
        this.tone(110, 2.5, { type: 'sine', vol: 0.35 * v });
        this.tone(277, 1.6, { type: 'sine', vol: 0.12 * v });
        break;
      case 'select':
        this.tone(660, 0.05, { type: 'triangle', vol: 0.15 * v });
        break;
      case 'ack':
        this.tone(520, 0.06, { type: 'triangle', vol: 0.15 * v });
        this.tone(780, 0.06, { type: 'triangle', vol: 0.12 * v, delay: 0.05 });
        break;
      case 'chop':
        this.noise(0.08, { vol: 0.35 * v, freq: 900, q: 3 });
        this.tone(180, 0.06, { type: 'square', vol: 0.08 * v });
        break;
      case 'bark':
        this.noise(0.06, { vol: 0.25 * v, freq: 900, q: 4 });
        this.noise(0.06, { vol: 0.25 * v, freq: 1100, q: 4, delay: 0.09 });
        this.tone(190, 0.16, { type: 'triangle', vol: 0.25 * v, slide: -60, delay: 0.18 });
        break;
      case 'lullaby':
        [988, 784, 659, 523].forEach((f, i) => this.tone(f, 0.45, { type: 'sine', vol: 0.12 * v, delay: i * 0.16 }));
        break;
      case 'hush':
        this.noise(0.45, { vol: 0.2 * v, freq: 3200, q: 0.8 });
        this.noise(0.3, { vol: 0.12 * v, freq: 900, q: 0.8, delay: 0.3 });
        break;
      case 'bloom':
        [523, 659, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.12 * v, delay: i * 0.07 }));
        break;
      case 'volley':
        for (let i = 0; i < 6; i++) this.noise(0.06, { vol: 0.22 * v, freq: 1500 + i * 130, q: 2, delay: i * 0.09 });
        break;
      case 'treefall':
        this.noise(0.5, { vol: 0.3 * v, freq: 300, q: 0.8, type: 'lowpass' });
        break;
      case 'hit':
        this.noise(0.07, { vol: 0.3 * v, freq: 2500, q: 2 });
        this.tone(1400, 0.04, { type: 'square', vol: 0.05 * v, slide: -600 });
        break;
      case 'hitBuilding':
        this.noise(0.1, { vol: 0.3 * v, freq: 600, q: 1.5 });
        break;
      case 'bow':
        this.tone(900, 0.08, { type: 'triangle', vol: 0.1 * v, slide: -500 });
        break;
      case 'bolt':
        this.noise(0.12, { vol: 0.2 * v, freq: 1600, q: 1 });
        break;
      case 'axe':
        this.tone(500, 0.12, { type: 'triangle', vol: 0.1 * v, slide: -250 });
        break;
      case 'cannon':
        this.noise(0.25, { vol: 0.5 * v, freq: 260, q: 0.8, type: 'lowpass' });
        break;
      case 'burst':
        this.noise(0.4, { vol: 0.4 * v, freq: 340, q: 0.7, type: 'lowpass' });
        break;
      case 'death':
        this.tone(320, 0.35, { type: 'sawtooth', vol: 0.1 * v, slide: -220 });
        break;
      case 'collapse':
        this.noise(0.9, { vol: 0.5 * v, freq: 200, q: 0.7, type: 'lowpass' });
        this.tone(90, 0.6, { type: 'sine', vol: 0.3 * v, slide: -40 });
        break;
      case 'build':
        this.noise(0.05, { vol: 0.3 * v, freq: 1800, q: 4 });
        this.noise(0.05, { vol: 0.3 * v, freq: 1800, q: 4, delay: 0.18 });
        break;
      case 'complete':
        this.tone(523, 0.12, { type: 'triangle', vol: 0.2 * v });
        this.tone(659, 0.12, { type: 'triangle', vol: 0.2 * v, delay: 0.1 });
        this.tone(784, 0.2, { type: 'triangle', vol: 0.2 * v, delay: 0.2 });
        break;
      case 'ready':
        this.tone(440, 0.08, { type: 'square', vol: 0.08 * v });
        this.tone(660, 0.12, { type: 'square', vol: 0.08 * v, delay: 0.08 });
        break;
      case 'alert':
        this.tone(220, 0.35, { type: 'sawtooth', vol: 0.18 * v });
        this.tone(165, 0.5, { type: 'sawtooth', vol: 0.18 * v, delay: 0.3 });
        break;
      case 'error':
        this.tone(140, 0.15, { type: 'square', vol: 0.12 * v });
        break;
      case 'victory':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.25, delay: i * 0.18 }));
        break;
      case 'defeat':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, { type: 'sawtooth', vol: 0.12, delay: i * 0.25 }));
        break;
      default:
        break;
    }
  }
}
