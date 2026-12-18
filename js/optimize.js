/* =============================================================================
   Banna House — static geometry, batched
   The house is built the clearest way to write it: one small box for every pier
   of a wall, every mullion, every chair leg. That is thousands of meshes, and a
   draw call each. This pass walks the finished scene once and folds every static
   mesh into one merged mesh per material, so the house draws in a few dozen
   calls instead of thousands. Nothing about the model changes: same geometry,
   same place, same material.

   What is left alone, because something about it changes after the build:
     · instanced meshes (already a single call), sprites, and the sky;
     · glass, balustrades and anything else drawn transparent, whose draw order
       matters, and anything that neither writes depth nor casts one;
     · the contents of a container marked userData.batchRoot — a door leaf that
       swings on its hinge. What is inside such a container still batches with
       itself, so it turns as one.
   ============================================================================= */

window.BH = window.BH || {};

(function () {
'use strict';

/* the group a mesh belongs to: the nearest container that moves or is hidden,
   or the scene itself */
function batchRoot(o, scene) {
  let p = o.parent;
  while (p && p !== scene) {
    if (p.userData && p.userData.batchRoot) return p;
    p = p.parent;
  }
  return scene;
}

function isStatic(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return false;
  if (o.userData && o.userData.noMerge) return false;
  const m = o.material;
  if (!m || Array.isArray(m)) return false;
  if (m.transparent || m.opacity < 1 || m.depthWrite === false) return false;
  const g = o.geometry;
  return !!(g && g.attributes && g.attributes.position && g.attributes.position.count);
}

/* the mesh's geometry, flattened into plain arrays, in the space of its batch */
function stamped(mesh, toRoot) {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  g.applyMatrix4(toRoot);
  if (!g.attributes.normal) g.computeVertexNormals();
  const count = g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const tex = new Float32Array(count * 2);
  pos.set(g.attributes.position.array.subarray(0, count * 3));
  nor.set(g.attributes.normal.array.subarray(0, count * 3));
  if (g.attributes.uv) tex.set(g.attributes.uv.array.subarray(0, count * 2));
  g.dispose();
  return { pos, nor, tex, count };
}

window.BH.optimize = function optimize(scene) {
  scene.updateMatrixWorld(true);

  const buckets = new Map();
  scene.traverse((o) => {
    if (!isStatic(o)) return;
    const root = batchRoot(o, scene);
    const key = root.uuid + '|' + o.material.uuid;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { root, material: o.material, meshes: [] }));
    b.meshes.push(o);
  });

  let folded = 0;
  let batches = 0;

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;      // one mesh is already one call

    const inv = new THREE.Matrix4().copy(b.root.matrixWorld).invert();
    const local = new THREE.Matrix4();
    const parts = b.meshes.map((m) => stamped(m, local.multiplyMatrices(inv, m.matrixWorld)));

    let total = 0;
    for (const p of parts) total += p.count;

    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const tex = new Float32Array(total * 2);
    let at = 0;
    for (const p of parts) {
      pos.set(p.pos, at * 3);
      nor.set(p.nor, at * 3);
      tex.set(p.tex, at * 2);
      at += p.count;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(tex, 2));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const merged = new THREE.Mesh(geo, b.material);
    merged.name = 'batch-' + (b.material.name || 'surface');
    merged.castShadow = b.meshes.some((m) => m.castShadow);
    merged.receiveShadow = b.meshes.some((m) => m.receiveShadow);
    b.root.add(merged);
    for (const m of b.meshes) if (m.parent) m.parent.remove(m);

    folded += b.meshes.length;
    batches += 1;
  }

  let left = 0;
  scene.traverse((o) => { if (o.isMesh) left += 1; });
  return { folded, batches, meshes: left };
};

})();
