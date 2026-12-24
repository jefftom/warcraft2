// Many copies of one model, each in a pose of its own, for a few draw calls: the base
// of the unit layer's batches (units.js for models made of stiff parts, painted.js for
// figures with soft weights). Each copy's bones are a row of a float texture, three
// texels a bone (the rows of a 3x4 matrix), which the vertex shader reads.

import * as THREE from 'three';

export class InstanceBatch {
  /** `bones`: how many a model has. */
  constructor(layer, bones) {
    this.layer = layer;
    this.bones = bones;
    this.uniforms = { uBones: { value: null } };
    this.capacity = 0;
    this.meshes = [];
    this.list = [];
    this.texture = null;
  }

  /** What is drawn for each copy: a list of { geometry, material, depth, shadow, order }. */
  parts() {
    return [];
  }

  ensure(n) {
    if (n <= this.capacity) return;
    let cap = Math.max(16, this.capacity);
    while (cap < n) cap *= 2;
    this.disposeGpu();
    const width = this.bones * 3;
    this.boneData = new Float32Array(width * cap * 4);
    const tex = new THREE.DataTexture(this.boneData, width, cap, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.texture = tex;
    this.uniforms.uBones.value = tex;
    this.matrices = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    for (const { geometry, material, depth, shadow, order = 0 } of this.parts()) {
      const mesh = new THREE.InstancedMesh(geometry, material, cap);
      mesh.instanceMatrix = this.matrices;
      mesh.instanceColor = this.colors;
      mesh.customDepthMaterial = depth;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.count = 0;
      mesh.visible = false;
      this.layer.group.add(mesh);
      this.meshes.push(mesh);
    }
    this.capacity = cap;
  }

  commit(n) {
    for (const mesh of this.meshes) {
      mesh.count = n;
      mesh.visible = n > 0;
    }
    if (n > 0) {
      this.matrices.needsUpdate = true;
      this.colors.needsUpdate = true;
      this.texture.needsUpdate = true;
    }
  }

  disposeGpu() {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.meshes = [];
    if (this.texture) this.texture.dispose();
    this.texture = null;
  }

  dispose() {
    this.disposeGpu();
  }
}
