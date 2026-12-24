// The colours that tell things apart. The clear set keeps its distance under
// every common kind of colour blindness (checked by simulating them; blue and
// purple, for one, are nearly the same to many people in the usual set).
// It is chosen before anything is drawn and stays until the page is reloaded.

import { TEAM_COLORS } from './config.js';

/** Rings, bars and marks. `good` and `bad` are "r,g,b" for tiles one can or can't build on. */
export const SIGNAL = {
  own: '#46ff63',
  ally: '#5bc8ff',
  foe: '#ff4a3d',
  neutral: '#ffe14a',
  go: '#5aff6a',
  strike: '#ff5040',
  good: '60,255,90',
  bad: '255,50,40',
  full: '#3bd14a',
  half: '#e8c33a',
  low: '#e5412f',
};

const CLEAR = {
  own: '#eaffff',
  ally: '#3f9bff',
  foe: '#e2480a',
  neutral: '#ffd84a',
  go: '#eaffff',
  strike: '#e2480a',
  good: '90,170,255',
  bad: '226,72,10',
  full: '#4aa8ff',
  half: '#ffd84a',
  low: '#e2480a',
};

const CLEAR_TEAMS = [
  { main: '#1b57c9', dark: '#103579', light: '#7fb0ff', line: '#4d8df0' },
  { main: '#9c2a12', dark: '#5c1608', light: '#ff8a66', line: '#c04a2a' },
  { main: '#d9c6ff', dark: '#9a84c9', light: '#f1e8ff', line: '#a084ea' },
  { main: '#ffc42e', dark: '#a87608', light: '#ffe08a', line: '#b98c12' },
];

export function useClearColors() {
  Object.assign(SIGNAL, CLEAR);
  CLEAR_TEAMS.forEach((c, i) => Object.assign(TEAM_COLORS[i], c));
}

/** The colour of a health bar. */
export const healthColor = (share) => (share > 0.6 ? SIGNAL.full : share > 0.3 ? SIGNAL.half : SIGNAL.low);
