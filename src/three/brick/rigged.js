// Figures whose hinged parts are all one skinned mesh, for units there can be
// a crowd of: one draw call each, however many joints they have.

import * as THREE from 'three';
import { merge } from './kit.js';

/**
 * Joins hinged parts ([geometry, x, y, z] each, where the hinge stands at rest)
 * into one skinned geometry. Every part follows the bone of the same number.
 */
export function skin(parts) {
  const geos = parts.map(([geo, ...at], bone) => {
    const g = geo.clone().translate(...at);
    const n = g.attributes.position.count;
    const index = new Uint16Array(n * 4);
    const weight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      index[i * 4] = bone;
      weight[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    return g;
  });
  return { geometry: merge(geos), inverses: parts.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)) };
}

/**
 * A model from joints { name: { at: [x, y, z], parent, geos } }, parents first.
 * The pieces are given where they stand at rest, not relative to their hinge.
 */
export function jointed(joints) {
  const parts = Object.values(joints).map(({ at, geos }) => [merge(geos).translate(-at[0], -at[1], -at[2]), ...at]);
  return { ...skin(parts), joints };
}

/** A posable copy of a jointed model: { mesh, bones: { name: Bone }, loose: bones without a parent }. */
export function assemble(model, material) {
  const bones = {};
  const loose = [];
  for (const [name, { at, parent }] of Object.entries(model.joints)) {
    const b = (bones[name] = new THREE.Bone());
    b.position.set(...at);
    if (parent) {
      b.position.sub(new THREE.Vector3(...model.joints[parent].at));
      bones[parent].add(b);
    } else loose.push(b);
    b.userData.rest = b.position.clone();
  }
  const mesh = new THREE.SkinnedMesh(model.geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Room for every pose, so nothing has to be measured as the bones move.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 1.5);
  mesh.bind(new THREE.Skeleton(Object.values(bones), model.inverses), new THREE.Matrix4());
  return { mesh, bones, loose };
}
