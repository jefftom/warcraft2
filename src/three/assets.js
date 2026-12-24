// Loads .glb models, over HTTP or from the single-file build.

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadBytes } from '../embedded.js';

/** Resolves to the parsed glTF at `base + path`. */
export async function loadModel(path, base = '') {
  return new GLTFLoader().parseAsync(await loadBytes(path, base), '');
}
