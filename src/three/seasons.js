// How the seasons look (`game.map.season`): light, ground, shore, sea and
// weather of the standard 3D style, and the light of the toy ones. What grows
// is built in woods.js; the bricks have a table of their own in
// brick/seasons.js. A map keeps its season for good, so everything here is
// read once, when the view is made.

import { SEASONS } from '../config.js';

// GLSL is put into the shaders of water.js, which explain the names in use here:
// `vFogXZ` is the place on the map in tiles and `uSea` the tiling noise (red a web,
// green clouds, blue-alpha the slope of small waves).

/** Wind has blown the snow into long low waves; the hollows are blue. */
const DRIFTS = /* glsl */ `
float hollow = texture2D( uSea, vFogXZ * 0.052 ).g * 0.6 + texture2D( uSea, vFogXZ * 0.19 ).g * 0.4;
diffuseColor.rgb *= mix( vec3( 0.8, 0.88, 1.0 ), vec3( 1.04, 1.03, 1.0 ), smoothstep( 0.34, 0.62, hollow ) );`;
const DRIFT_SLOPE = /* glsl */ `
vec2 lie = ( texture2D( uSea, vFogXZ * 0.047 ).ba - 0.5 ) * 0.5 + ( texture2D( uSea, vFogXZ.yx * 0.13 ).ba - 0.5 ) * 0.24;
normal = normalize( normal + ( viewMatrix * vec4( - lie.x, 0.0, - lie.y, 0.0 ) ).xyz );`;

/** Baked earth: a net of cracks where it is driest, each with a lit far lip. */
const CRACKS = /* glsl */ `
vec2 bend = ( texture2D( uSea, vFogXZ * 0.057 ).ba - 0.5 ) * 0.035;
float parched = smoothstep( 0.44, 0.6, texture2D( uSea, vFogXZ * 0.027 + 0.3 ).g );
float net = texture2D( uSea, vFogXZ * 0.079 + bend ).r;
float finer = texture2D( uSea, vFogXZ * 0.21 + bend ).r;
float lip = texture2D( uSea, ( vFogXZ - vec2( 0.05, 0.07 ) ) * 0.079 + bend ).r;
diffuseColor.rgb *= 1.0 + 0.22 * parched * smoothstep( 0.72, 0.9, lip );
diffuseColor.rgb *= 1.0 - 0.72 * parched * smoothstep( 0.78, 0.94, net ) - 0.24 * parched * smoothstep( 0.74, 0.95, finer );`;

/** Ice: a sheet along the land that breaks up into floes farther out. */
const ICE = /* glsl */ `
{
  float off = shore + ( texture2D( uSea, vFogXZ * 0.031 ).g - 0.5 ) * 4.2;
  float open = smoothstep( 0.5, 3.6, off );
  vec2 at = vFogXZ + vec2( sin( uTide * 0.11 + vFogXZ.y * 0.2 ), cos( uTide * 0.09 + vFogXZ.x * 0.2 ) ) * 0.12 * open;
  float limit = mix( 0.95, -0.08, open );
  float web1 = texture2D( uSea, at * 0.062 ).r;
  float web2 = texture2D( uSea, ( at - vec2( 0.0, 0.1 ) ) * 0.062 ).r;
  ice = 1.0 - smoothstep( limit - 0.05, limit + 0.01, web1 );
  float wall = ( 1.0 - smoothstep( limit - 0.05, limit + 0.01, web2 ) ) * ( 1.0 - ice );
  vec3 top = mix( vec3( 0.42, 0.63, 0.74 ), vec3( 0.66, 0.77, 0.84 ), smoothstep( 0.42, 0.62, wob * 0.5 + cloud * 0.5 ) );
  top *= 1.0 + 0.22 * smoothstep( limit - 0.34, limit - 0.05, web1 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.32, 0.42 ), wall );
  diffuseColor.rgb = mix( diffuseColor.rgb, top, ice );
  diffuseColor.a = max( diffuseColor.a, max( ice * 0.97, wall ) );
  foam = max( foam, ice );
}`;

/** Scum on the swamp: yellow-green rafts that drift about. */
const SCUM = /* glsl */ `
{
  float raft = texture2D( uSea, vFogXZ * 0.062 + vec2( uTide * 0.003, uTide * -0.002 ) + ( wob - 0.5 ) * 0.05 ).g * 0.66 + texture2D( uSea, vFogXZ * 0.31 ).g * 0.24 + texture2D( uSea, vFogXZ * 0.9 ).g * 0.1;
  float scum = smoothstep( 0.535, 0.56, raft - smoothstep( 1.0, 7.0, shore ) * 0.07 ) * smoothstep( 0.02, 0.3, shore );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.12, 0.15, 0.03 ), vec3( 0.24, 0.25, 0.06 ), smoothstep( 0.54, 0.64, raft ) ), scum * 0.8 );
  foam = max( foam, scum * 0.7 );
}`;

export const LOOKS = {
  summer: {
    void: 0x0b0d07, // past the edge of the map, and the same in linear light
    gone: [0.0034, 0.004, 0.0021],
    light: { sky: 0xcfe0ff, earth: 0x4a3b22, ambient: 1.15, sun: 0xfff0d6, strength: 2.6, from: [-20, 34, -13] },
    brickLight: { sky: 0xcfe0ff, earth: 0x4a3b22, ambient: 0.6, sun: 0xfff0d6, strength: 2.2, from: [-20, 34, -13], table: 0x1a120c },
    roomLight: { sky: 0xf3ead8, earth: 0x7a5a3c, ambient: 0.6, sun: 0xffe3bd, strength: 2.35, from: [-20, 34, -13], table: 0x1a120c },
    ground: {
      low: [70, 118, 40],
      high: [104, 148, 56],
      patch: { color: [128, 140, 62], from: 0.62, to: 0.95, ragged: 0, amount: 0.45 },
      forest: [40, 64, 26],
      needles: [86, 66, 38],
      dirt: [[128, 96, 58], [156, 122, 78]],
      gravel: [132, 126, 114],
      // Little marks drawn on the open ground, and on dirt and rock.
      blades: ['rgba(150,190,80,0.35)', 'rgba(30,60,20,0.35)'],
      grit: ['rgba(80,60,36,0.45)', 'rgba(190,165,120,0.4)'],
    },
    shore: { sand: '#d6c08a', bed: '#3f6f68', caustics: [0.5, 0.62, 0.5] },
    water: { colors: ['#4fb3a6', '#2b7f96', '#1d567f', '#153f68'], foam: [0.86, 0.94, 0.93], surf: 1 },
    cloud: [[0.62, 0.52, 0.38], [0.7, 0.62, 0.5]], // of dust, near the ground and higher up
    grit: { dust: [0.66, 0.62, 0.55], thin: [0.72, 0.68, 0.6], chips: [0.5, 0.48, 0.44] },
  },
  winter: {
    outline: true, // rings and marks need a dark edge on white ground
    void: 0x090c12,
    gone: [0.0027, 0.0037, 0.006],
    haze: { color: 0xb9cbe2, reach: 5.5 },
    // A low, pale sun, and blue shadows: most of what they get comes from the sky.
    light: { sky: 0xa9c6ff, earth: 0x8f98ab, ambient: 1.25, sun: 0xffecd6, strength: 2.3, from: [-25, 27, -15] },
    brickLight: { sky: 0x9dbcff, earth: 0x5d6679, ambient: 0.55, sun: 0xffeedb, strength: 2.15, mirror: 0.2, from: [-24, 29, -15], table: 0x12151b },
    roomLight: { sky: 0xdfe8f5, earth: 0x7d7468, ambient: 0.66, sun: 0xf4f1ee, strength: 1.95, from: [-20, 34, -13], table: 0x15130f },
    ground: {
      low: [180, 192, 209],
      high: [212, 217, 222],
      patch: { color: [118, 122, 78], from: 0.8, to: 0.9, ragged: 0.3, amount: 0.82 },
      forest: [128, 142, 162],
      needles: [104, 100, 92],
      dirt: [[112, 96, 82], [142, 124, 106]],
      gravel: [138, 146, 158],
      blades: ['rgba(255,255,255,0.5)', 'rgba(120,140,170,0.3)'],
      grit: ['rgba(74,60,50,0.45)', 'rgba(226,232,240,0.5)'],
    },
    shore: { sand: '#b9cddb', bed: '#2f5a6c', caustics: [0.16, 0.24, 0.28], ground: DRIFTS, slope: DRIFT_SLOPE },
    water: { colors: ['#4d8fa3', '#23607d', '#173f5e', '#102c47'], foam: [0.8, 0.88, 0.93], surf: 0.35, extra: ICE, web: 1.25 },
    cloud: [[0.82, 0.86, 0.93], [0.9, 0.93, 0.98]],
    grit: { dust: [0.86, 0.9, 0.96], thin: [0.92, 0.95, 1], chips: [0.5, 0.52, 0.56] },
    weather: { kind: 'snow', count: 1500 },
    brickWeather: { kind: 'studs', count: 420 },
  },
  wastes: {
    void: 0x0e0906,
    gone: [0.0044, 0.0027, 0.0018],
    haze: { color: 0xc98a58, reach: 4.6 },
    light: { sky: 0xdcbfa6, earth: 0x6b4430, ambient: 1.3, sun: 0xffdcb4, strength: 2.7, from: [-23, 30, -14] },
    brickLight: { sky: 0xeac7a2, earth: 0x57301f, ambient: 0.6, sun: 0xffd9ac, strength: 2.3, from: [-22, 31, -14], table: 0x1a0f0a },
    roomLight: { sky: 0xf0d2ae, earth: 0x6b3f28, ambient: 0.6, sun: 0xffcf96, strength: 2.45, from: [-21, 32, -13], table: 0x1a0f0a },
    ground: {
      low: [108, 74, 58],
      high: [146, 104, 76],
      patch: { color: [136, 124, 110], from: 0.6, to: 0.84, ragged: 0.3, amount: 0.7 },
      forest: [88, 71, 63],
      needles: [128, 102, 80],
      dirt: [[78, 66, 60], [104, 90, 80]],
      gravel: [66, 60, 62],
      blades: ['rgba(196,140,92,0.32)', 'rgba(58,28,20,0.4)'],
      grit: ['rgba(44,34,30,0.5)', 'rgba(168,142,116,0.4)'],
    },
    shore: { sand: '#7d5c36', bed: '#3a4320', caustics: [0.1, 0.13, 0.03], ground: CRACKS },
    water: { colors: ['#6b7434', '#4c5c2a', '#374a28', '#283a24'], foam: [0.5, 0.52, 0.3], surf: 0.3, extra: SCUM },
    cloud: [[0.5, 0.36, 0.28], [0.58, 0.44, 0.36]],
    grit: { dust: [0.42, 0.34, 0.3], thin: [0.52, 0.42, 0.36], chips: [0.24, 0.22, 0.24] },
    weather: { kind: 'embers', count: 340 },
    brickWeather: { kind: 'sparks', count: 110 },
  },
};

/** The season of a map, or summer for one that nobody here has heard of. */
export const seasonOf = (map) => (Object.hasOwn(SEASONS, map.season) && LOOKS[map.season] ? map.season : 'summer');
