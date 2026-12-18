(function () {
'use strict';

const { OrbitControls } = THREE;
const { createWorld } = BH;

/* anything that throws on the way up is shown on the overlay, never swallowed */
try {
  start();
} catch (err) {
  if (window.bhFail) window.bhFail(err && err.message ? err.message : String(err));
  else throw err;
}

function start() {
  const canvas = document.getElementById('scene');
  const hud = document.getElementById('hud');
  const loading = document.getElementById('loading');
  const viewButtons = [...document.querySelectorAll('[data-view]')];
  const walkButton = document.getElementById('walk');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.89;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // the sun never moves, so the shadow map is redrawn only when something that
  // casts one has changed: a door swinging
  renderer.shadowMap.autoUpdate = false;

  const world = createWorld({ renderer });
  const { scene, views, colliders, doors, groundY, eye, walkStart } = world;

  const camera = new THREE.PerspectiveCamera(42, 1, 0.4, 1000);
  // pointer capture can be refused for a pointer that has just gone; a drag
  // still works without it, and no error is thrown into the page
  const capturePointer = canvas.setPointerCapture.bind(canvas);
  const releasePointer = canvas.releasePointerCapture.bind(canvas);
  canvas.setPointerCapture = (id) => { try { capturePointer(id); } catch (e) {} };
  canvas.releasePointerCapture = (id) => { try { releasePointer(id); } catch (e) {} };
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.maxPolarAngle = Math.PI * 0.49;
  orbit.minDistance = 6;
  orbit.maxDistance = 260;

  /* ------------------------------------------------------------- resizing */
  let mode = 'orbit';
  let tween = null;
  // the lens of the view the camera rests on: wide for a walk round the house,
  // long and flat for the front elevation the approved render is taken with
  let viewFov = 42;

  /* the page draws when something has changed, and stays still when nothing
     has: a house standing in the evening light costs no frames at all */
  let dirty = true;
  let shadows = true;
  function invalidate(shade) {
    dirty = true;
    if (shade) shadows = true;
  }

  function applyProjection() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.fov = mode === 'walk' ? 62 : viewFov;
    // with no words beside the model, it is centred; a page with a text column composes it to the right
    if (mode !== 'walk' && w / h > 1.4 && !document.body.classList.contains('models-only')) {
      camera.setViewOffset(w * 1.2, h, 0, 0, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }

  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    applyProjection();
    invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  /* ------------------------------------------------------------ orbit views */
  function flyTo(name) {
    // a tall, narrow viewport needs to stand further back
    const v = (name === 'air' && camera.aspect < 1.15) ? views.airPortrait : views[name];
    if (!v) return;
    setMode('orbit');
    tween = {
      t: 0,
      from: camera.position.clone(),
      fromTarget: orbit.target.clone(),
      to: new THREE.Vector3(...v.pos),
      toTarget: new THREE.Vector3(...v.target),
      fromFov: camera.fov,
      toFov: v.fov || 42,
    };
    viewButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
  }

  viewButtons.forEach((b) => b.addEventListener('click', () => flyTo(b.dataset.view)));

  /* ------------------------------------------------------------- walk mode */
  const player = { x: walkStart.pos[0], z: walkStart.pos[2], y: 0, yaw: walkStart.yaw, pitch: walkStart.pitch };
  const keys = new Set();
  const RADIUS = 0.7;
  const WALK = 9.5;   // feet per second
  const RUN = 16;
  let dragging = false;
  let lastPointer = null;

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    walkButton.setAttribute('aria-pressed', String(next === 'walk'));
    hud.hidden = next !== 'walk';
    if (hint) hint.hidden = next === 'walk';
    document.body.classList.toggle('is-walking', next === 'walk');
    applyProjection();
    orbit.enabled = next === 'orbit';
    if (next === 'walk') {
      tween = null;
      viewFov = 42;
      player.x = walkStart.pos[0];
      player.z = walkStart.pos[2];
      player.yaw = walkStart.yaw;
      player.pitch = walkStart.pitch;
      player.y = groundY(player.x, player.z);
      viewButtons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      canvas.focus();
    } else {
      dragging = false;
      guide.hidden = true;
      for (const d of doors) d.target = 0;    // the house is shut again when you step out
      orbit.target.set(player.x, 6, player.z);
      camera.position.set(player.x + 16, 12, player.z + 22);
      orbit.update();
    }
    invalidate();
  }

  walkButton.addEventListener('click', () => setMode(mode === 'walk' ? 'orbit' : 'walk'));
  document.getElementById('leave').addEventListener('click', () => setMode('orbit'));

  // a phone has no keyboard: hold the button to walk forward
  const goButton = document.getElementById('go');
  if (!window.matchMedia('(pointer: coarse)').matches) goButton.remove();
  if (goButton.isConnected) {
    goButton.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add('w'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      goButton.addEventListener(ev, () => keys.delete('w'));
    }
  }

  /* every door in the house opens as you come to it, and shuts behind you */
  const guide = document.getElementById('guide');

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mode === 'walk') setMode('orbit');
    if (mode !== 'walk') return;
    if (/^(w|a|s|d|shift|arrowup|arrowdown|arrowleft|arrowright)$/i.test(e.key)) {
      keys.add(e.key.toLowerCase());
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'walk') return;
    dragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'walk' || !dragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };
    player.yaw -= dx * 0.004;
    player.pitch = THREE.MathUtils.clamp(player.pitch - dy * 0.003, -0.9, 0.5);
    invalidate();
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  /* push the player out of any solid box they overlap (circle vs box) */
  function resolve(x, z) {
    const foot = player.y + 0.4;
    const head = player.y + eye;
    for (const c of colliders) {
      if (c.open) continue;
      // a wall on another floor is not in the way
      if (c.y1 < foot || c.y0 > head) continue;
      const cx = THREE.MathUtils.clamp(x, c.x0, c.x1);
      const cz = THREE.MathUtils.clamp(z, c.z0, c.z1);
      let dx = x - cx;
      let dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = (RADIUS - d) / d;
        x += dx * push;
        z += dz * push;
      } else {
        // centre is inside the box: leave by the nearest side
        const l = x - c.x0, r = c.x1 - x, t = z - c.z0, b = c.z1 - z;
        const m = Math.min(l, r, t, b);
        if (m === l) x = c.x0 - RADIUS;
        else if (m === r) x = c.x1 + RADIUS;
        else if (m === t) z = c.z0 - RADIUS;
        else z = c.z1 + RADIUS;
      }
    }
    return [x, z];
  }

  /* one vector, reused: walking allocates nothing per frame */
  const look = new THREE.Vector3();

  /* returns whether anything moved, so a walker standing still costs no frames */
  function updateWalk(dt) {
    let moved = false;
    let fx = 0, fz = 0;
    if (keys.has('w') || keys.has('arrowup')) fz -= 1;
    if (keys.has('s') || keys.has('arrowdown')) fz += 1;
    if (keys.has('a') || keys.has('arrowleft')) fx -= 1;
    if (keys.has('d') || keys.has('arrowright')) fx += 1;

    if (fx || fz) {
      const len = Math.hypot(fx, fz);
      fx /= len;
      fz /= len;
      const sp = (keys.has('shift') ? RUN : WALK) * dt;
      // forward is (−sin yaw, −cos yaw); right is (cos yaw, −sin yaw)
      const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
      player.x += (fz * s + fx * c) * sp;
      player.z += (fz * c - fx * s) * sp;
      [player.x, player.z] = resolve(player.x, player.z);
      moved = true;
    }
    player.x = THREE.MathUtils.clamp(player.x, -40, 90);
    player.z = THREE.MathUtils.clamp(player.z, -40, 110);

    const targetY = groundY(player.x, player.z);
    if (Math.abs(targetY - player.y) > 0.002) moved = true;
    player.y += (targetY - player.y) * Math.min(1, dt * 14);

    // a door swings open as you reach it, and shuts once you are well past it
    for (const d of doors) {
      const dist = Math.hypot(d.x - player.x, d.z - player.z);
      if (dist < d.reach) d.target = 1;
      else if (dist > d.reach + 2) d.target = 0;
    }

    // outside the house, say where the way in is
    const inside = (player.x > 24.2 && player.x < 45.2 && player.z > 15.8 && player.z < 79.2)
      || (player.x > 4.8 && player.x < 45.2 && player.z > 20.8 && player.z < 79.2);
    guide.hidden = inside;

    const headY = player.y + eye;
    const cp = Math.cos(player.pitch);
    camera.position.set(player.x, headY, player.z);
    look.set(
      player.x - Math.sin(player.yaw) * cp,
      headY + Math.sin(player.pitch),
      player.z - Math.cos(player.yaw) * cp,
    );
    camera.lookAt(look);
    return moved;
  }

  /* ------------------------------------------------------------ the loop
     One frame is drawn when one is due: while the orbit is still easing, while
     the camera flies to a view, while feet move, while a door swings, and once
     after anything else changes. Nothing else costs a frame. */
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);

    if (!onScreen) {
      requestAnimationFrame(frame);
      return;
    }

    if (mode === 'walk') {
      if (updateWalk(dt)) invalidate();
    } else if (tween) {
      tween.t = Math.min(1, tween.t + dt / 1.6);
      const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - ((-2 * tween.t + 2) ** 3) / 2;
      camera.position.lerpVectors(tween.from, tween.to, e);
      orbit.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (tween.toFov) {
        viewFov = tween.fromFov + (tween.toFov - tween.fromFov) * e;
        applyProjection();
      }
      if (tween.t >= 1) tween = null;
      orbit.update();
      invalidate();
    } else if (orbit.update()) {
      invalidate();       // the damping is still easing the camera into place
    }

    // a door swings open and shut on its hinge; the doorway is only free once it has
    let swinging = false;
    for (const d of doors) {
      if (d.t === d.target) continue;
      d.t += Math.sign(d.target - d.t) * Math.min(Math.abs(d.target - d.t), dt * 3.4);
      for (const leaf of d.leaves) leaf.g.rotation.y = leaf.yaw + leaf.s * d.t * 1.62;
      d.collider.open = d.t > 0.3;
      swinging = true;
    }
    if (swinging) invalidate(true);   // a swinging leaf throws a moving shadow

    if (!dirty) {
      requestAnimationFrame(frame);
      return;
    }
    dirty = false;
    if (shadows) {
      shadows = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------- nav, visibility, boot */
  const nav = document.getElementById('nav');
  const hint = document.getElementById('hint');
  function onScroll() {
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > window.innerHeight * 0.7);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  let onScreen = true;
  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen) invalidate();     // it was hidden while something last changed
  }, { threshold: 0 }).observe(canvas);

  const opening = camera.aspect < 1.15 ? views.airPortrait : views.front;
  viewFov = opening.fov || 42;
  camera.position.set(...opening.pos);
  orbit.target.set(...opening.target);
  applyProjection();
  orbit.update();
  renderer.compile(scene, camera);

  /* the overlay comes down once the loop is running behind it */
  let began = false;
  function begin() {
    if (began) return;
    began = true;
    window.__bhReady = true;
    loading.classList.add('done');
  }
  requestAnimationFrame(begin);
  setTimeout(begin, 2500);
  frame();
}

})();
