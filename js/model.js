/* =============================================================================
   Banna House — procedural model
   Units are feet. +x runs across the 50' frontage, +z runs from the street (0)
   to the rear (90), y is 0 at ground-floor level.

   The massing, floor heights and frontage are read from the approved drawings:
   a 500 sq yd plot on a 50 × 90 grid, a 23'-0" × 17'-6" car porch, a 5'-0"
   corridor down each side, three storeys over a basement. The finishes follow
   the approved elevation: split-face stone, limestone, teak screens, dark
   glass, frameless balustrades, warm cove light.
   ============================================================================= */

(function () {
'use strict';

/* ------------------------------------------------------------------ levels */
const L = {
  gf: 0,
  f1: 12,
  f2: 23.5,
  roof: 35,
  wall: 0.8,
};

/* ------------------------------------------------------------- footprints */
const A = { x0: 4, x1: 26, z0: 15, z1: 46 }; // left mass — plastered render
const B = { x0: 26, x1: 46, z0: 13, z1: 46 }; // right mass — split-face stone
const C = { x0: 4, x1: 46, z0: 46, z1: 80 }; // rear mass

const PLOT = { w: 50, d: 90 };
const STREET_Y = -1.3;
const EYE = 5.6;

/* a fixed seed, so the model builds the same way twice */
let seed = 20261218;
function rnd() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return ((seed >>> 0) % 100000) / 100000;
}

/* ========================================================= canvas textures */
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function speckle(ctx, size, n, a) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd() * a})` : `rgba(0,0,0,${rnd() * a})`;
    const s = 1 + rnd() * 2.2;
    ctx.fillRect(rnd() * size, rnd() * size, s, s);
  }
}

function makeTextures() {
  /* split-face stone: warm pale ashlar, the way the approved render cuts it —
     light courses with the joint struck dark, not the slate it used to be */
  const stone = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#a29a88';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 9) {
      for (let x = 0; x < s; x += 17) {
        const light = rnd() > 0.55;
        ctx.fillStyle = light
          ? `rgba(255,251,242,${0.04 + rnd() * 0.12})`
          : `rgba(96,86,70,${0.04 + rnd() * 0.11})`;
        ctx.fillRect(x, y, 16, 8);
      }
      ctx.fillStyle = 'rgba(74,64,50,.22)';
      ctx.fillRect(0, y + 7, s, 1);
    }
    speckle(ctx, s, 1800, 0.05);
  });

  const lime = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d8cdb8';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 21) {
      ctx.fillStyle = 'rgba(120,104,80,.10)';
      ctx.fillRect(0, y, s, 1);
    }
    speckle(ctx, s, 2600, 0.09);
  });

  const timber = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#573b26';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 2) {
      const a = 0.06 + rnd() * 0.16;
      ctx.fillStyle = rnd() > 0.5 ? `rgba(30,18,10,${a})` : `rgba(140,102,68,${a * 0.42})`;
      ctx.fillRect(x, 0, 1.4, s);
    }
  });

  const paving = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#82827e';
    ctx.fillRect(0, 0, s, s);
    const bw = 64, bh = 32;
    for (let y = 0; y < s; y += bh) {
      const off = (y / bh) % 2 ? bw / 2 : 0;
      for (let x = -bw; x < s; x += bw) {
        const g = 118 + rnd() * 18;
        ctx.fillStyle = `rgb(${g - 2},${g},${g + 3})`;
        ctx.fillRect(x + off + 1, y + 1, bw - 2, bh - 2);
      }
    }
    ctx.strokeStyle = 'rgba(80,74,64,.35)';
    for (let y = 0; y < s; y += bh) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
    speckle(ctx, s, 1400, 0.07);
  });

  const asphalt = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#74777a';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 5000, 0.12);
  });

  const grass = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#5c6c40';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const g = 78 + rnd() * 62;
      ctx.fillStyle = `rgba(${g * 0.7},${g},${g * 0.55},.5)`;
      ctx.fillRect(rnd() * s, rnd() * s, 1, 2 + rnd() * 3);
    }
  });

  const gravel = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#8d8577';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 3000; i++) {
      const g = 110 + rnd() * 70;
      ctx.fillStyle = `rgb(${g},${g - 4},${g - 14})`;
      ctx.beginPath();
      ctx.arc(rnd() * s, rnd() * s, 1 + rnd() * 2.2, 0, 6.3);
      ctx.fill();
    }
  });

  /* the apron of patterned pavers where the drive crosses the footpath: square
     setts set diamond-wise, the way the approved render lays them */
  const apron = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#7f7870';
    ctx.fillRect(0, 0, s, s);
    const w = 32;
    for (let y = -w; y < s + w; y += w) {
      for (let x = -w; x < s + w; x += w) {
        const g = 132 + rnd() * 30;
        ctx.fillStyle = `rgb(${g},${g - 7},${g - 21})`;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y + 1);
        ctx.lineTo(x + w - 1, y + w / 2);
        ctx.lineTo(x + w / 2, y + w - 1);
        ctx.lineTo(x + 1, y + w / 2);
        ctx.closePath();
        ctx.fill();
      }
    }
    speckle(ctx, s, 1400, 0.06);
  });

  paving.repeat.set(6, 10);
  grass.repeat.set(5, 5);
  gravel.repeat.set(3, 3);
  asphalt.repeat.set(8, 8);
  apron.repeat.set(3, 1);

  /* the dark charcoal panel of the left tower: nearly flat, with fine
     striations and the joints of the panels */
  const panel = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#33383e';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = `rgba(210,220,230,${0.02 + rnd() * 0.03})`;
      ctx.fillRect(0, y, s, 1);
    }
    ctx.fillStyle = 'rgba(12,14,16,.75)';
    for (let x = 0; x < s; x += 64) ctx.fillRect(x, 0, 2, s);
    for (let y = 0; y < s; y += 128) ctx.fillRect(0, y, s, 2);
    speckle(ctx, s, 700, 0.025);
  });

  /* the dark slate stone the right block is built in: large charcoal blocks */
  const slate = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#343e48';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 34) {
      for (let x = -40; x < s; x += 64) {
        const ox = (y / 34) % 2 ? 32 : 0;
        const g = 44 + rnd() * 22;
        ctx.fillStyle = `rgb(${g - 4},${g + 4},${g + 16})`;
        ctx.fillRect(x + ox + 1, y + 1, 62, 32);
      }
      ctx.fillStyle = 'rgba(9,11,13,.7)';
      ctx.fillRect(0, y, s, 2);
    }
    speckle(ctx, s, 1500, 0.045);
  });

  /* warm travertine: the cream stone of the right block's lower floors */
  const trav = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#cbbd9f';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 9) {
      const a = 0.1 + rnd() * 0.2;
      ctx.fillStyle = rnd() > 0.45 ? `rgba(240,229,206,${a})` : `rgba(132,116,88,${a})`;
      ctx.fillRect(0, y, s, 2 + rnd() * 4);
      if (rnd() > 0.4) {
        const x = rnd() * s;
        ctx.fillStyle = 'rgba(104,88,64,.22)';
        ctx.fillRect(x, y, 1.5 + rnd() * 3, 9);
      }
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(92,76,54,.2)';
      ctx.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 4, 1 + rnd() * 2);
    }
    speckle(ctx, s, 800, 0.04);
  });

  /* board-formed architectural concrete: the frames, the portal, the steps */
  const conc = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#adb1b3';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 34) {
      ctx.fillStyle = 'rgba(92,96,98,.4)';
      ctx.fillRect(0, y, s, 2);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      ctx.fillRect(0, y + 2, s, 1);
    }
    for (let i = 0; i < 90; i++) {
      const r = 6 + rnd() * 18;
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,252,246,.05)' : 'rgba(88,82,72,.05)';
      ctx.beginPath(); ctx.arc(rnd() * s, rnd() * s, r, 0, 6.3); ctx.fill();
    }
    speckle(ctx, s, 1100, 0.04);
  });

  /* the patterned paving of the drive apron, as the render lays it */
  const checker = canvasTex(256, (ctx, s) => {
    const n = 8, w = s / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const g = 92 + ((x + y) % 2) * 46 + rnd() * 10;
        ctx.fillStyle = `rgb(${g},${g - 4},${g - 10})`;
        ctx.fillRect(x * w, y * w, w, w);
      }
    }
    ctx.strokeStyle = 'rgba(38,38,36,.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * w, 0); ctx.lineTo(i * w, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * w); ctx.lineTo(s, i * w); ctx.stroke();
    }
    speckle(ctx, s, 800, 0.05);
  });

  trav.repeat.set(3, 2);
  slate.repeat.set(3, 2);
  conc.repeat.set(2, 2);
  checker.repeat.set(6, 2);

  return { stone, lime, timber, paving, asphalt, grass, gravel, apron, panel, slate, trav, conc, checker };
}

/* =============================================================== the world */
function createWorld({ renderer } = {}) {
  const tx = makeTextures();
  const scene = new THREE.Scene();
  const colliders = [];
  const doors = [];

  /* ------------------------------------------------------------- materials */
  const M = {
    render: new THREE.MeshStandardMaterial({ color: 0xd8dcdc, roughness: 0.94, metalness: 0, envMapIntensity: 0.4 }),
    renderSoft: new THREE.MeshStandardMaterial({ color: 0xc9cdcd, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 }),
    lime: new THREE.MeshStandardMaterial({ map: tx.lime, roughness: 0.88, metalness: 0, envMapIntensity: 0.4 }),
    stone: new THREE.MeshStandardMaterial({ map: tx.stone, roughness: 0.82, metalness: 0.04, envMapIntensity: 0.5 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x2f353a, roughness: 0.78, metalness: 0.06, envMapIntensity: 0.5 }),
    timber: new THREE.MeshStandardMaterial({ map: tx.timber, roughness: 0.58, metalness: 0, envMapIntensity: 0.3 }),
    timberDark: new THREE.MeshStandardMaterial({ map: tx.timber, color: 0xab9279, roughness: 0.6, metalness: 0, envMapIntensity: 0.3 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.42, metalness: 0.85, envMapIntensity: 0.8 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x0d1519, roughness: 0.05, metalness: 0.94, envMapIntensity: 1.6,
      transparent: true, opacity: 0.92,
    }),
    glassWarm: new THREE.MeshPhysicalMaterial({
      color: 0x101613, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.3,
      transparent: true, opacity: 0.92,
    }),
    rail: new THREE.MeshPhysicalMaterial({
      color: 0xbcd4dd, roughness: 0.03, metalness: 0.06, transparent: true, opacity: 0.13,
      envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false,
    }),
    railSteel: new THREE.MeshStandardMaterial({ color: 0x9aa1a4, roughness: 0.38, metalness: 0.9, envMapIntensity: 1.1 }),
    paving: new THREE.MeshStandardMaterial({ map: tx.paving, roughness: 0.9, metalness: 0, envMapIntensity: 0.25 }),
    apron: new THREE.MeshStandardMaterial({ map: tx.apron, roughness: 0.92, metalness: 0, envMapIntensity: 0.25 }),
    asphalt: new THREE.MeshStandardMaterial({ map: tx.asphalt, roughness: 0.96, metalness: 0, envMapIntensity: 0.25 }),
    grass: new THREE.MeshStandardMaterial({ map: tx.grass, roughness: 1, metalness: 0, envMapIntensity: 0.2 }),
    gravel: new THREE.MeshStandardMaterial({ map: tx.gravel, roughness: 1, metalness: 0, envMapIntensity: 0.2 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x2c261e, roughness: 1, metalness: 0 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x44542f, roughness: 0.95, metalness: 0, flatShading: true, envMapIntensity: 0.15 }),
    leafDark: new THREE.MeshStandardMaterial({ color: 0x333f24, roughness: 0.97, metalness: 0, flatShading: true, envMapIntensity: 0.15 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x6b5a44, roughness: 0.95, metalness: 0 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffb45f, toneMapped: false }),
    // the ground storey of the front, in the limestone the approved elevation shows
    ground: new THREE.MeshStandardMaterial({ map: tx.lime, roughness: 0.86, metalness: 0, envMapIntensity: 0.45 }),
    // the teak battens, held apart from the teak gate and pier so the screens read on their own
    slat: new THREE.MeshStandardMaterial({ map: tx.timber, roughness: 0.58, metalness: 0, envMapIntensity: 0.3 }),
    // the lighter leaf of a plant catching the evening sky
    leafLight: new THREE.MeshStandardMaterial({ color: 0x55682f, roughness: 0.95, metalness: 0, flatShading: true, envMapIntensity: 0.2 }),
    // the pale seed heads the ornamental grasses carry over their blades
    leafPlume: new THREE.MeshStandardMaterial({ color: 0x9a8a5c, roughness: 1, metalness: 0, flatShading: true, envMapIntensity: 0.2 }),
    // a dry frond hanging under the crown of a palm
    leafDry: new THREE.MeshStandardMaterial({ color: 0x8a6c40, roughness: 1, metalness: 0, flatShading: true, envMapIntensity: 0.1 }),
    // the shadow gap every joint is struck with, from the facade panels to the gate
    gap: new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    // warm brass for the small fittings: the lock plate, the tap, the lamp stems
    brass: new THREE.MeshStandardMaterial({ color: 0xa98544, roughness: 0.34, metalness: 0.9, envMapIntensity: 1.0 }),
    // the struck joint of laid masonry, a shade darker than the stone it parts
    joint: new THREE.MeshStandardMaterial({ color: 0x887c6a, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    // the materials of the approved render: dark charcoal panel and slate,
    // warm travertine, board-formed concrete and the patterned apron paving
    darkPanel: new THREE.MeshStandardMaterial({ map: tx.panel, roughness: 0.68, metalness: 0.12, envMapIntensity: 0.6 }),
    darkStone: new THREE.MeshStandardMaterial({ map: tx.slate, roughness: 0.78, metalness: 0.06, envMapIntensity: 0.55 }),
    trav: new THREE.MeshStandardMaterial({ map: tx.trav, roughness: 0.9, metalness: 0, envMapIntensity: 0.35 }),
    conc: new THREE.MeshStandardMaterial({ map: tx.conc, roughness: 0.9, metalness: 0, envMapIntensity: 0.35 }),
    checker: new THREE.MeshStandardMaterial({ map: tx.checker, roughness: 0.92, metalness: 0, envMapIntensity: 0.25 }),
  };
  // every material carries its role, which names the batches the model is drawn in
  for (const role of Object.keys(M)) M[role].name = role;

  /* ---------------------------------------------------------- lit windows
     A room lit behind its glass is what makes the front read as a home at
     dusk. Each room is one small canvas — the wall under its cove light, sheer
     curtains, the shape of a sofa or a lamp — and every lit window in the house
     is drawn in one instanced batch per canvas, so a hundred lit windows cost
     three draw calls, not a hundred. */
  function roomCanvas(kind) {
    return canvasTex(256, (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      if (kind === 2) {
        // a drawn sheer, glowing from the room behind it: folds floor to head
        const bg = ctx.createLinearGradient(0, 0, 0, s);
        bg.addColorStop(0, '#e4b078');
        bg.addColorStop(0.45, '#c88b52');
        bg.addColorStop(1, '#74421d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += 9) {
          const w = 3 + rnd() * 3;
          ctx.fillStyle = `rgba(255,229,188,${0.1 + rnd() * 0.24})`;
          ctx.fillRect(x, 0, w, s);
          ctx.fillStyle = `rgba(68,34,13,${0.06 + rnd() * 0.15})`;
          ctx.fillRect(x + w, 0, 2 + rnd() * 2, s);
        }
        const cove = ctx.createLinearGradient(0, 0, 0, s * 0.14);
        cove.addColorStop(0, 'rgba(255,246,224,.88)');
        cove.addColorStop(1, 'rgba(255,224,180,0)');
        ctx.fillStyle = cove;
        ctx.fillRect(0, 0, s, s * 0.14);
      } else {
        // the room wall, brightest under its ceiling light
        const wall = ctx.createLinearGradient(0, 0, 0, s);
        wall.addColorStop(0, kind ? '#f0bc84' : '#e8ac70');
        wall.addColorStop(0.3, kind ? '#d89454' : '#c68448');
        wall.addColorStop(0.76, '#8a4c25');
        wall.addColorStop(1, '#46230e');
        ctx.fillStyle = wall;
        ctx.fillRect(0, 0, s, s);
        // the cove line where the wall meets the ceiling
        const cove = ctx.createLinearGradient(0, 0, 0, s * 0.18);
        cove.addColorStop(0, 'rgba(255,238,206,.9)');
        cove.addColorStop(0.3, 'rgba(255,208,156,.4)');
        cove.addColorStop(1, 'rgba(255,196,132,0)');
        ctx.fillStyle = cove;
        ctx.fillRect(0, 0, s, s * 0.18);

        // sheer curtains drawn to the sides of the opening
        const folds = (x0, x1) => {
          for (let x = x0; x < x1; x += 7) {
            ctx.fillStyle = `rgba(255,232,198,${0.14 + rnd() * 0.3})`;
            ctx.fillRect(x, 0, 3, s);
            ctx.fillStyle = `rgba(62,30,11,${0.08 + rnd() * 0.16})`;
            ctx.fillRect(x + 3, 0, 2, s);
          }
        };
        folds(0, s * 0.19);
        folds(s * (kind ? 0.8 : 0.86), s);

        // the furniture low in the room, and a lamp glowing on a table
        ctx.fillStyle = 'rgba(42,22,10,.55)';
        ctx.fillRect(s * 0.2, s * 0.74, s * 0.58, s * 0.26);
        ctx.fillRect(s * 0.26, s * 0.66, s * 0.46, s * 0.1);
        const lampX = kind ? s * 0.72 : s * 0.28;
        const lamp = ctx.createRadialGradient(lampX, s * 0.62, 0, lampX, s * 0.62, s * 0.2);
        lamp.addColorStop(0, 'rgba(255,238,205,.96)');
        lamp.addColorStop(0.24, 'rgba(255,208,152,.58)');
        lamp.addColorStop(1, 'rgba(255,190,128,0)');
        ctx.fillStyle = lamp;
        ctx.fillRect(lampX - s * 0.2, s * 0.42, s * 0.4, s * 0.4);
      }
      // the edges of the plate fall away toward the frame, so it never reads
      // as a pasted rectangle
      ctx.globalCompositeOperation = 'destination-in';
      for (const horizontal of [true, false]) {
        const fade = horizontal
          ? ctx.createLinearGradient(0, 0, s, 0)
          : ctx.createLinearGradient(0, 0, 0, s);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(0.07, 'rgba(0,0,0,1)');
        fade.addColorStop(0.93, 'rgba(0,0,0,1)');
        fade.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, s, s);
      }
      ctx.globalCompositeOperation = 'source-over';
    });
  }
  const roomTexs = [roomCanvas(0), roomCanvas(1), roomCanvas(2)];
  const lit = [];

  /* --------------------------------------------------------------- helpers */
  function box(mat, [sx, sy, sz], [x, y, z], { rotY = 0, cast = true, receive = true, parent = scene } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y + sy / 2, z);
    if (rotY) m.rotation.y = rotY;
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  /* a solid for walking: x and z footprint, and the height it fills, so a wall
     on the ground floor does not block a walker on the floor above */
  function solid(x0, x1, z0, z1, y0 = 0, y1 = 60) { colliders.push({ x0, x1, z0, z1, y0, y1 }); }

  function plane(mat, [sx, sz], [x, y, z]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  /* a facade: a wall built from panels around its openings, in local space
     (x 0..w from the left, y 0..h, z ±depth/2). Openings get a frame, glazing,
     mullions and — usually — a lit room behind. */
  function facade({ w, h, holes = [], mat, depth = L.wall, glow = 0.86, mullion = 3.4, litAll = false }) {
    const g = new THREE.Group();
    const pier = (x0, x1, y0, y1) => {
      if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
      // box() takes the base y and adds half its height, so pass y0
      box(mat, [x1 - x0, y1 - y0, depth], [(x0 + x1) / 2, y0, 0], { parent: g });
    };

    const hs = holes.slice().sort((a, b) => a.x0 - b.x0);
    let cx = 0;
    for (const o of hs) {
      pier(cx, o.x0, 0, h);
      pier(o.x0, o.x1, 0, o.y0);
      pier(o.x0, o.x1, o.y1, h);
      cx = o.x1;

      const ow = o.x1 - o.x0;
      const oh = o.y1 - o.y0;
      const omx = (o.x0 + o.x1) / 2;
      const omy = (o.y0 + o.y1) / 2;
      const fr = 0.13;

      box(M.metal, [fr, oh, 0.34], [o.x0 + fr / 2, o.y0, 0], { parent: g, cast: false });
      box(M.metal, [fr, oh, 0.34], [o.x1 - fr / 2, o.y0, 0], { parent: g, cast: false });
      box(M.metal, [ow, fr, 0.34], [omx, o.y0, 0], { parent: g, cast: false });
      box(M.metal, [ow, fr, 0.34], [omx, o.y1 - fr, 0], { parent: g, cast: false });

      // an open doorway is the way in, so it is left unwalled
      if (o.open) continue;
      box(o.door ? M.glassWarm : M.glass, [ow - fr * 1.7, oh - fr * 1.7, 0.1], [omx, o.y0 + fr, 0], { parent: g, cast: false });
      // the sash inside the outer frame, set back a step: the glass reads as
      // a framed sash, the room beyond as depth, not as one flat panel
      const sf = 0.1, si = 0.28;
      box(M.metal, [sf, oh - si * 2, 0.26], [o.x0 + si + sf / 2, o.y0 + si, 0], { parent: g, cast: false });
      box(M.metal, [sf, oh - si * 2, 0.26], [o.x1 - si - sf / 2, o.y0 + si, 0], { parent: g, cast: false });
      box(M.metal, [ow - si * 2, sf, 0.26], [omx, o.y0 + si, 0], { parent: g, cast: false });
      box(M.metal, [ow - si * 2, sf, 0.26], [omx, o.y1 - si - sf, 0], { parent: g, cast: false });

      const n = Math.max(1, Math.round(ow / mullion));
      for (let i = 1; i < n; i++) {
        box(M.metal, [0.14, oh - fr * 1.7, 0.2], [o.x0 + (ow * i) / n, o.y0 + fr, 0], { parent: g, cast: false });
      }
      if (o.transom) {
        box(M.metal, [ow - fr * 1.7, 0.14, 0.2], [omx, o.y0 + oh * 0.68, 0], { parent: g, cast: false });
      }
      // a limestone sill under every opening clear of the floor, projecting past
      // the wall on both faces and standing a hair proud of the wall panel, with
      // the joint under it reading dark
      if (o.y0 > 1.2) {
        box(M.lime, [ow + 0.46, 0.17, depth + 0.34], [omx, o.y0 - 0.15, 0], { parent: g, cast: false });
        box(M.lime, [ow + 0.42, 0.05, depth + 0.28], [omx, o.y0 - 0.2, 0], { parent: g, cast: false });
      }
      // the frame is struck off the wall with a shadow line at its head, and
      // down its jambs where it stands clear of the ground
      box(M.gap, [ow + 0.16, 0.12, depth + 0.03], [omx, o.y1 - 0.12, 0], { parent: g, cast: false });
      if (o.y0 > 1.2) {
        box(M.gap, [0.1, oh + 0.12, depth + 0.03], [o.x0 + 0.05, o.y0, 0], { parent: g, cast: false });
        box(M.gap, [0.1, oh + 0.12, depth + 0.03], [o.x1 - 0.05, o.y0, 0], { parent: g, cast: false });
      }

      // some rooms are lit behind the glass; they are collected and drawn
      // together, one instanced batch per room canvas
      if ((litAll || rnd() < glow) && !o.dark) {
        lit.push({
          g, x: omx, y: omy, z: depth / 2 - 0.32,
          w: ow - fr * 2 - 0.1, h: oh - fr * 2 - 0.1,
          k: Math.floor(rnd() * roomTexs.length),
        });
      }
    }
    pier(cx, w, 0, h);
    return g;
  }

  function frontWall(x0, zPlane, y0, spec) {
    const g = facade(spec);
    g.position.set(x0, y0, zPlane + L.wall / 2);
    house.add(g);
    return g;
  }

  function backWall(x1, zPlane, y0, spec) {
    const g = facade(spec);
    g.rotation.y = Math.PI;
    g.position.set(x1, y0, zPlane - L.wall / 2);
    house.add(g);
    return g;
  }

  /* side wall; holes are given in world z and mapped to the local x axis */
  function sideWall({ x, face, z0, z1, y0, spec, mat }) {
    const w = z1 - z0;
    const holes = (spec.holes || []).map((h) => ({
      x0: face === 'east' ? h.z0 - z0 : z1 - h.z1,
      x1: face === 'east' ? h.z1 - z0 : z1 - h.z0,
      y0: h.y0, y1: h.y1, door: h.door, transom: h.transom,
    }));
    const g = facade({ ...spec, mat, w, holes });
    if (face === 'east') {
      g.rotation.y = -Math.PI / 2;
      g.position.set(x - L.wall / 2, y0, z0);
    } else {
      g.rotation.y = Math.PI / 2;
      g.position.set(x + L.wall / 2, y0, z1);
    }
    house.add(g);
    return g;
  }

  /* vertical timber battens, centred on x */
  function slatScreen({ w, h, y, z, x, count, mat = M.slat, size = [0.26, 0.5] }) {
    const geo = new THREE.BoxGeometry(size[0], h, size[1]);
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const step = w / count;
    for (let i = 0; i < count; i++) {
      m.makeTranslation(x - w / 2 + step * (i + 0.5), y + h / 2, z);
      inst.setMatrixAt(i, m);
    }
    inst.castShadow = true;
    inst.receiveShadow = true;
    house.add(inst);
    return inst;
  }

  /* a warm point of light, as a soft additive sprite */
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,.9)');
    grd.addColorStop(0.18, 'rgba(255,240,216,.5)');
    grd.addColorStop(0.45, 'rgba(255,214,168,.17)');
    grd.addColorStop(0.72, 'rgba(255,200,140,.04)');
    grd.addColorStop(1, 'rgba(255,200,140,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  function glowSprite([x, y, z], scale = 5, colour = 0xffb877, opacity = 0.45) {
    scale *= 0.62;
    opacity *= 0.78;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: colour, transparent: true, opacity,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    s.position.set(x, y, z);
    s.scale.setScalar(scale);
    scene.add(s);
    return s;
  }

  /* ----------------------------------------------------------------- site */
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x74726c, roughness: 1, metalness: 0, envMapIntensity: 0.1, name: 'groundSurf' });
  plane(groundMat, [5000, 5000], [25, STREET_Y - 0.08, 40]);
  plane(M.asphalt, [2000, 26], [25, STREET_Y, -14]);
  box(M.lime, [PLOT.w + 60, 1.3, 0.7], [PLOT.w / 2, STREET_Y, 0.15]);
  plane(M.paving, [150, 3.6], [25, STREET_Y + 0.04, -2.3]);
  /* the kerb, the gutter running against it, and the apron of diamond setts
     where the drive crosses the footpath */
  box(M.conc, [PLOT.w + 60, 0.18, 0.34], [PLOT.w / 2, STREET_Y - 0.12, -4.12], { cast: false });
  // the kerb is laid in lengths, its joints struck on the face
  for (let x = -30; x < 80; x += 4.6) {
    box(M.joint, [0.1, 0.175, 0.36], [x, STREET_Y - 0.117, -4.12], { cast: false });
  }
  box(M.stoneDark, [PLOT.w + 60, 0.03, 0.5], [PLOT.w / 2, STREET_Y - 0.03, -4.5], { cast: false });
  plane(M.apron, [13.4, 1.2], [12, STREET_Y + 0.06, -3.55]);
  box(M.railSteel, [13.4, 0.03, 0.1], [12, STREET_Y + 0.07, -3.42], { cast: false });   // the drain across the apron

  box(M.soil, [PLOT.w, 1.29, PLOT.d], [PLOT.w / 2, STREET_Y, PLOT.d / 2], { cast: false });
  plane(M.paving, [PLOT.w, PLOT.d], [PLOT.w / 2, 0.022, PLOT.d / 2]);
  plane(M.grass, [40, 8], [25, 0.034, 85.2]);
  plane(M.gravel, [24, 6.6], [36, 0.038, 5.2]);

  /* the drive: in at the gate, across the front of the beds, up to the porch.
     Its edges are lit with the warm strip the elevation carries. */
  const strip = (x0, z0, x1, z1) => box(M.led, [Math.abs(x1 - x0) + 0.1, 0.05, Math.abs(z1 - z0) + 0.1],
    [(x0 + x1) / 2, 0.035, (z0 + z1) / 2], { cast: false });
  strip(5.9, 1.5, 5.9, 12.4);             // the west edge, in from the gate
  strip(30.2, 1.9, 30.2, 12.6);            // past the foot of the planted bed
  strip(36.0, 8.4, 36.0, 12.8);            // and up beside the porch

  /* -------------------------------------------------------- boundary wall */
  const pierMatRun = new THREE.MeshStandardMaterial({ map: tx.lime, color: 0xc9bda6, roughness: 0.86, metalness: 0, name: 'pier' });
  const wallH = 7.0;
  function boundaryRun(x0, x1, z0, z1, alongX = true, dark = false) {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const sx = alongX ? x1 - x0 : 0.8;
    const sz = alongX ? 0.8 : z1 - z0;
    box(M.stoneDark, [sx + 0.12, 2.6, sz + 0.12], [cx, 0, cz]);
    box(dark ? M.stoneDark : pierMatRun, [sx, wallH - 2.6, sz], [cx, 2.6, cz]);
    box(M.stoneDark, [sx + 0.02, 0.1, sz + 0.02], [cx, wallH - 0.1, cz], { cast: false });   // the shadow gap under the coping
    box(dark ? M.trav : M.lime, [sx + 0.3, 0.35, sz + 0.3], [cx, wallH, cz]);
    // the wall reads as built: the pale wall is coursed with its bed joints
    // struck a shade darker, thick enough to hold steady while the camera moves
    const len = alongX ? x1 - x0 : z1 - z0;
    for (const side of [-1, 1]) {
      const fx = alongX ? cx : cx + side * ((alongX ? sz : sx) / 2 + 0.005);
      const fz = alongX ? cz + side * ((alongX ? sz : sx) / 2 + 0.005) : cz;
      for (const y of [3.7, 4.9, 6.1]) {
        box(M.joint,
          alongX ? [len, 0.09, 0.025] : [0.025, 0.09, len],
          alongX ? [cx, y, fz] : [fx, y, cz],
          { cast: false });
      }
    }
    solid(x0 - 0.25, x1 + 0.25, z0 - 0.25, z1 + 0.25);
  }
  boundaryRun(0, 1.6, 0, 0.8);
  // the approved render keeps no tall wall right of the gate: the front
  // garden steps up from a low basalt wall at the street, open to the house
  boundaryRun(0, 0.8, 0.8, 90, false);
  boundaryRun(49.2, 50, 0.8, 90, false, true);
  boundaryRun(0, 0.8, 0, 0.8);
  boundaryRun(49.2, 50, 0, 0.8, true, true);
  boundaryRun(0, 50, 89.2, 90);

  // piers break up the long runs: each is banded with the shadow joint, capped
  // in limestone, and washed from a small up-light at its foot
  for (const x of [2]) {
    box(pierMatRun, [1.0, 7.8, 1.0], [x, 0, 0.4]);
    for (const jy of [2.7, 4.9, 6.6]) box(M.joint, [1.04, 0.04, 1.04], [x, jy, 0.4], { cast: false });
    box(M.lime, [1.15, 0.28, 1.15], [x, 7.8, 0.4], { cast: false });
    box(M.metal, [0.3, 0.36, 0.16], [x, 0.1, -0.17], { cast: false });
    box(M.led, [0.22, 0.08, 0.08], [x, 0.44, -0.14], { cast: false });
    glowSprite([x, 0.85, -0.3], 3.6, 0xffb066, 0.2);
  }
  for (let z = 8; z < 88; z += 14) {
    for (const px of [0.4, 49.6]) {
      box(px === 49.6 ? M.stoneDark : pierMatRun, [1.0, 7.8, 1.0], [px, 0, z]);
      for (const jy of [2.7, 4.9, 6.6]) box(M.joint, [1.04, 0.04, 1.04], [px, jy, z], { cast: false });
      box(px === 49.6 ? M.trav : M.lime, [1.15, 0.28, 1.15], [px, 7.8, z], { cast: false });
    }
  }

  // the portal of the render's entry stands from the foot gate to the pylon:
  // a concrete pier, the slim post shared by the foot gate, the vehicle pier
  // and the end pier the garden wall meets
  const PH = 9.55;                    // the underside of the portal's head
  const PT = 1.7;                      // and its depth, as the render heads it
  box(M.conc, [1.0, PH + PT, 1.3], [2.1, 0, 0.4]);
  box(M.conc, [1.1, PH + PT, 1.3], [5.6, 0, 0.4]);
  box(M.conc, [1.1, PH + PT, 1.3], [18.4, 0, 0.4]);
  box(M.stone, [1.7, 8.6, 1.5], [22.35, 0, 0.45]);
  box(M.gap, [1.74, 0.1, 1.52], [22.35, 8.5, 0.45], { cast: false });
  box(M.stone, [1.96, 0.26, 1.76], [22.35, 8.6, 0.45]);
  box(M.metal, [0.3, 5.4, 0.12], [22.35, 1.2, -0.3], { cast: false });
  box(M.led, [0.12, 5.0, 0.05], [22.35, 1.4, -0.38], { cast: false });
  glowSprite([22.35, 4.2, -0.52], 4.6, 0xffb060, 0.55);
  box(M.lime, [1.2, 0.3, 1.5], [2.1, PH + PT, 0.4]);
  box(M.lime, [1.3, 0.3, 1.5], [5.6, PH + PT, 0.4]);
  box(M.lime, [1.3, 0.3, 1.5], [18.4, PH + PT, 0.4]);
  // the concrete portal over both gates, the head of the render's entry: its
  // head is lined in teak and washed warmly from the downlights let into it,
  // and its top comes up to the slab of the floor above, as the render sets it
  box(M.conc, [21.7, PT, 1.05], [12.2, PH, 0.45]);
  // the board marks struck across the face of the portal head and its piers
  for (let i = 1; i < 4; i++) {
    box(M.joint, [21.5, 0.05, 0.03], [12.2, PH + i * (PT / 4), -0.09], { cast: false });
  }
  box(M.gap, [21.1, 0.08, 1.07], [12.2, PH - 0.08, 0.45], { cast: false });
  // the soffit of the portal, lined in teak and lit from the three downlights
  // the render lets into it, with its warm strip along the street edge
  box(M.timber, [20.4, 0.16, 0.86], [12.2, PH - 0.16, 0.5], { cast: false });
  box(M.led, [20.0, 0.06, 0.1], [12.2, PH - 0.2, 0.06], { cast: false });
  box(M.metal, [20.0, 0.07, 0.14], [12.2, PH - 0.13, 0.04], { cast: false });
  for (const dx of [7.6, 12.2, 16.6]) {
    box(M.metal, [0.46, 0.08, 0.46], [dx, PH - 0.24, 0.62], { cast: false });
    box(M.led, [0.32, 0.05, 0.32], [dx, PH - 0.28, 0.62], { cast: false });
    glowSprite([dx, PH - 0.6, 0.66], 5.2, 0xffb060, 0.9);
    glowSprite([dx, PH - 1.8, 1.1], 7.0, 0xff8a3c, 0.34);
  }
  // a vertical light slit in the street face of the piers, set in its housing
  for (const px of [2.1, 18.4, 22.3]) {
    box(M.metal, [0.26, 7.8, 0.14], [px, 1.4, -0.28], { cast: false });
    box(M.led, [0.1, 7.4, 0.06], [px, 1.6, -0.36], { cast: false });
    glowSprite([px, 2.0, -0.52], 4.2, 0xffb060, 0.5);
    glowSprite([px, 6.8, -0.52], 3.6, 0xffb060, 0.42);
  }
  // the intercom on the post between the two gates
  box(M.metal, [0.3, 0.55, 0.08], [5.6, 4.5, -0.28], { cast: false });
  box(M.brass, [0.12, 0.12, 0.05], [5.6, 4.83, -0.33], { cast: false });

  /* the approach: four treads up from the footpath to the pedestrian gate at
     the left, each with the warm line of the render under its nose */
  for (let i = 0; i < 4; i++) {
    const depth = 3.1 - i * 0.55;
    const z = -2.55 + i * 0.45;
    const top = STREET_Y + (i + 1) * 0.325;
    box(M.conc, [2.9, top - STREET_Y, depth], [3.85, STREET_Y, z], { cast: false });
    box(M.led, [2.8, 0.07, 0.06], [3.85, top - 0.13, z - depth / 2 - 0.01], { cast: false });
  }
  // the drive rises from the footpath to the vehicle gate on the same line
  // the checker apron lays down, so the cars come up off the road in one plane
  {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 3.9), M.checker);
    ramp.position.set(12.15, (STREET_Y + 0.06) / 2, -1.3);
    ramp.rotation.x = -Math.atan2(-STREET_Y, 3.9);
    ramp.receiveShadow = true;
    scene.add(ramp);
  }

  /* the vehicle gate — two timber leaves with the diamond of the render */
  const gateGlow = new THREE.MeshBasicMaterial({ color: 0xffc48a, toneMapped: false });
  function gateLeaf(hingeX, dir) {
    const g = new THREE.Group();
    g.userData.batchRoot = true;          // it swings on its hinge
    const w = 5.75, h = 8.95;
    box(M.timberDark, [w, h, 0.28], [(dir * w) / 2, 0, 0], { parent: g });
    for (const yy of [0.25, h - 0.55, h * 0.5 - 0.15]) {
      box(M.timber, [w - 0.3, 0.3, 0.12], [(dir * w) / 2, yy, -0.18], { parent: g, cast: false });
    }
    const rhombus = (half, mat, z) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, half);
      sh.lineTo(half * 0.87, 0);
      sh.lineTo(0, -half);
      sh.lineTo(-half * 0.87, 0);
      sh.closePath();
      const geo = new THREE.ShapeGeometry(sh);
      mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(dir * (w / 2 - 0.15), h * 0.48, z);
      g.add(m);
    };
    rhombus(2.3, M.timber, -0.25);
    rhombus(2.1, gateGlow, -0.29);
    rhombus(1.84, M.timber, -0.32);           // the light reads as a line between two timber diamonds
    // the thin line of light the render draws round the outside of the diamond
    const ring = (half, width, mat, z) => {
      const k = 0.87;
      const sh = new THREE.Shape();
      sh.moveTo(0, half); sh.lineTo(half * k, 0); sh.lineTo(0, -half); sh.lineTo(-half * k, 0); sh.closePath();
      const hh = half - width;
      const hole = new THREE.Path();
      hole.moveTo(0, hh); hole.lineTo(-hh * k, 0); hole.lineTo(0, -hh); hole.lineTo(hh * k, 0); hole.closePath();
      sh.holes.push(hole);
      mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
      m.position.set(dir * (w / 2 - 0.15), h * 0.48, z);
      g.add(m);
    };
    ring(2.44, 0.045, gateGlow, -0.4);
    // the leaf is boarded vertically, behind the chevrons and the diamond
    for (let i = 0; i < 14; i++) {
      box(M.timber, [0.2, h - 0.4, 0.08], [dir * (0.32 + (i * (w - 0.64)) / 13), 0.2, -0.16], { parent: g, cast: false });
    }
    // the chevron boards the approved render boards its leaves with: each
    // leaf is laid in a V of diagonal boards that opens to the diamond
    for (const s of [-1, 1]) {
      for (const off of [-1.25, -0.45, 0.45, 1.25]) {
        const board = box(M.timber, [w * 0.52, 0.3, 0.1],
          [(dir * w) / 2, h * 0.48 + off, -0.19], { parent: g, cast: false });
        board.rotation.z = s * 0.74;
      }
    }
    // a black steel frame round the whole leaf, as the render frames them:
    // a stile at each edge, a rail at its head and its foot
    box(M.metal, [0.26, h, 0.18], [dir * 0.13, 0, -0.26], { parent: g, cast: false });
    box(M.metal, [0.26, h, 0.18], [dir * (w - 0.13), 0, -0.26], { parent: g, cast: false });
    box(M.metal, [w, 0.28, 0.18], [(dir * w) / 2, 0.12, -0.26], { parent: g, cast: false });
    box(M.metal, [w, 0.28, 0.18], [(dir * w) / 2, h - 0.16, -0.26], { parent: g, cast: false });
    for (let i = 0; i < 7; i++) {
      const sx = dir * (0.7 + (i * (w - 1.4)) / 6);
      for (const yy of [0.6, h - 0.72]) {
        box(M.metal, [0.09, 0.09, 0.07], [sx, yy, -0.36], { parent: g, cast: false });
      }
    }
    // the pull and the lock, on the stile where the two leaves meet
    box(M.metal, [0.16, 2.6, 0.16], [dir * (w - 1.0), h * 0.42, -0.34], { parent: g, cast: false });
    box(M.metal, [0.3, 0.95, 0.07], [dir * (w - 0.28), h * 0.42, -0.26], { parent: g, cast: false });
    box(M.brass, [0.22, 0.22, 0.09], [dir * (w - 0.28), h * 0.42 + 0.4, -0.35], { parent: g, cast: false });
    // two hinge straps and their barrel, hung off the pier side
    for (const hy of [1.0, h - 2.0]) {
      box(M.metal, [2.1, 0.18, 0.1], [dir * 1.0, hy, -0.22], { parent: g, cast: false });
      for (const bx of [0.6, 1.3, 1.9]) {
        box(M.metal, [0.1, 0.1, 0.07], [dir * bx, hy + 0.04, -0.28], { parent: g, cast: false });
      }
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h - 0.5, 8), M.metal);
    barrel.position.set(0, (h - 0.5) / 2 + 0.25, 0.08);
    g.add(barrel);
    g.position.set(hingeX, 0.2, 0.35);
    scene.add(g);
    return g;
  }
  const gateL = gateLeaf(6.25, 1);
  const gateR = gateLeaf(18.05, -1);
  glowSprite([5.2, 10.2, -0.7], 6, 0xffb877, 0.32);
  glowSprite([18.8, 10.2, -0.7], 6, 0xffb877, 0.32);
  glowSprite([22.3, 10.2, -0.7], 5, 0xffb877, 0.28);
  glowSprite([8.6, 4.4, -1.0], 9, 0xff9d52, 0.42);
  glowSprite([16.0, 4.4, -1.0], 9, 0xff9d52, 0.42);

  // the pedestrian gate, narrow and shut beside the vehicle leaves, boarded
  // with the same chevrons and carrying the arrowhead of warm light the
  // approved render draws on it
  const ped = new THREE.Group();
  box(M.timberDark, [2.5, 8.9, 0.22], [-1.25, 0, 0], { parent: ped });
  for (let i = 0; i < 6; i++) {
    box(M.timber, [0.22, 8.4, 0.08], [-(0.24 + i * 0.4), 0.25, -0.15], { parent: ped, cast: false });
  }
  box(M.metal, [0.18, 8.9, 0.32], [-0.1, 0, 0], { parent: ped });
  box(M.metal, [0.18, 8.9, 0.32], [-2.4, 0, 0], { parent: ped });
  for (const s of [-1, 1]) {
    const board = box(M.timber, [2.9, 0.28, 0.1], [-1.25, 4.4, -0.19], { parent: ped, cast: false });
    board.rotation.z = s * 0.66;
  }
  // the arrowhead: a bar down the hinge edge and two legs meeting at the pull
  {
    const tri = [[-1.98, 1.9], [-1.98, 7.0], [-0.42, 4.45]];
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = tri[i], [bx, by] = tri[(i + 1) % 3];
      const len = Math.hypot(bx - ax, by - ay);
      const m = box(gateGlow, [len, 0.085, 0.07],
        [(ax + bx) / 2, (ay + by) / 2 - 0.04, -0.3], { parent: ped, cast: false });
      m.rotation.z = Math.atan2(by - ay, bx - ax);
    }
  }
  box(M.metal, [0.14, 2.2, 0.14], [-0.45, 3.3, -0.3], { parent: ped, cast: false });
  ped.position.set(5.05, 0.2, 0.35);
  scene.add(ped);

  /* ------------------------------------------------------------- planting */
  const shrubGeo = new THREE.IcosahedronGeometry(1, 0);
  function shrubPatch(points, mat) {
    const inst = new THREE.InstancedMesh(shrubGeo, mat, points.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    points.forEach((p, i) => {
      const s = p[3] || 1;
      e.set(rnd(), rnd() * 6.3, rnd() * 0.4);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(p[0], p[1] + s * 0.55, p[2]),
        q,
        new THREE.Vector3(s * (0.9 + rnd() * 0.4), s * (0.7 + rnd() * 0.4), s * (0.9 + rnd() * 0.4)),
      );
      inst.setMatrixAt(i, m);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
    return inst;
  }

  const frondGeo = new THREE.SphereGeometry(1, 7, 5);
  function palm(x, z, h = 15, tilt = 0, baseY = 0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.46, h, 8), M.trunk);
    trunk.position.y = h / 2;
    trunk.castShadow = true;
    g.add(trunk);
    // the rings of old leaf scars up the trunk, each barely proud of the bark
    for (let i = 0; i < 5; i++) {
      const at = 0.2 + i * 0.15;
      const r = 0.46 - 0.24 * at + 0.012;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.012, 0.12, 8), M.trunk);
      ring.position.y = h * at;
      ring.castShadow = false;
      g.add(ring);
    }
    // three rings of fronds — the upper lifted, the middle open, the lower
    // drooping — and a few dry ones under them, the way a palm carries its
    // crown: many narrow blades, not a few broad ones
    const rings = [[20, 0.3, 2.05, 0.24, 0.4], [20, 0.04, 2.35, -0.12, 0.46], [18, -0.28, 2.15, -0.46, 0.42], [10, -0.6, 1.6, -0.72, 0.34], [5, -0.86, 1.2, -0.95, 0.28]];
    let i = 0;
    for (const [n, lift, reach, drop, wide] of rings) {
      for (let j = 0; j < n; j++, i++) {
        const mat = i > 56 ? M.leafDry : (i % 7 === 6 ? M.leafLight : (i % 3 ? M.leaf : M.leafDark));
        const m = new THREE.Mesh(frondGeo, mat);
        const a = (j / n) * Math.PI * 2 + lift * 2.4 + rnd() * 0.22;
        m.scale.set(reach * (0.82 + rnd() * 0.34), 0.07, wide + rnd() * 0.16);
        const r = reach * 0.9;
        m.position.set(Math.cos(a) * r, h - 0.1 + drop + rnd() * 0.18, Math.sin(a) * r);
        m.rotation.set(0, -a, lift + rnd() * 0.2);
        m.castShadow = true;
        g.add(m);
      }
    }
    // the boot of old frond bases below the crown
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 1.1, 8), M.trunk);
    boot.position.y = h - 0.7;
    boot.castShadow = true;
    g.add(boot);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), M.leafDark);
    crown.position.y = h - 0.1;
    g.add(crown);
    g.position.set(x, baseY, z);
    g.rotation.z = tilt;
    scene.add(g);
    return g;
  }

  /* a rosette of pointed leaves standing in the beds: the agave of the render */
  const agaveGeo = new THREE.ConeGeometry(0.2, 1.9, 4, 1, true);
  function agave(x, y, z, s = 1) {
    const up = new THREE.Vector3(0, 1, 0);
    const out = new THREE.Vector3(0, 0, 1);
    const rings = [[8, 0.34, 1.0], [6, 0.62, 0.82], [5, 0.88, 0.62]];
    for (const [n, tilt, len] of rings) {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(agaveGeo, i % 3 ? M.leaf : M.leafLight);
        const a = (i / n) * Math.PI * 2 + tilt * 2.7;
        const h = 1.9 * s * len;
        const t = tilt * (0.75 + rnd() * 0.25);
        const st = Math.sin(t), ct = Math.cos(t);
        const ox = -Math.cos(a), oz = Math.sin(a);
        m.scale.set(s * (0.85 + rnd() * 0.3), s * len, s * 0.4);
        // lean the blade out from the crown, then turn it around the crown
        m.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(up, a))
          .multiply(new THREE.Quaternion().setFromAxisAngle(out, t));
        const r = s * 0.2;
        m.position.set(
          x + ox * (r + st * h / 2),
          y + 0.02 + ct * h / 2,
          z + oz * (r + st * h / 2),
        );
        m.castShadow = true;
        scene.add(m);
      }
    }
  }

  /* a bed of tall ornamental grass: one instanced batch of fine blades over
     every patch given as [x, y, z, width, depth, height] */
  const bladeGeo = new THREE.ConeGeometry(0.06, 1, 3, 1, true);
  function meadow(patches, n, mat = M.leafLight) {
    const inst = new THREE.InstancedMesh(bladeGeo, mat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const area = patches.reduce((a, b) => a + b[3] * b[4], 0);
    let at = 0;
    for (const [x, y, z, w, d, h] of patches) {
      const count = Math.round(n * (w * d) / area);
      for (let i = 0; i < count && at < n; i++, at++) {
        const hh = h * (0.5 + rnd() * 0.85);
        p.set(x + (rnd() - 0.5) * w, y + hh / 2 - 0.04, z + (rnd() - 0.5) * d);
        e.set((rnd() - 0.5) * 0.55, rnd() * 6.3, (rnd() - 0.5) * 0.55);
        q.setFromEuler(e);
        sc.set(0.7 + rnd() * 0.7, hh, 0.7 + rnd() * 0.7);
        m.compose(p, q, sc);
        inst.setMatrixAt(at, m);
      }
    }
    inst.count = at;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.name = 'meadow';
    scene.add(inst);
    return inst;
  }

  /* a clipped hedge along a line, as a run of low overlapping shrubs */
  function hedge(x0, z0, x1, z1, y, h = 1.6, mat = M.leafDark) {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.62));
    const s = h / 1.45;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([
        x0 + (x1 - x0) * t + (rnd() - 0.5) * 0.28,
        y,
        z0 + (z1 - z0) * t + (rnd() - 0.5) * 0.28,
        s * (0.92 + rnd() * 0.2),
      ]);
    }
    return shrubPatch(pts, mat);
  }

  /* front garden: the planted terrace in front of the right mass, built as the
     approved render builds it — a low basalt planter along the footpath with
     the bed of grasses and agaves behind it, a tall split-face limestone wall
     set back at the left with its warm vertical slit and the spiky planting on
     its top, and the black basalt water wall in front of it with the long
     horizontal line of light let into its face; the dark planter stepped up at
     the right carries the cycads. */
  // a narrow verge of grass between the footpath and the low garden wall
  plane(M.grass, [25.4, 0.62], [35.8, 0.045, -0.2]);
  // the low basalt wall along the street, capped dark, with the bed behind it
  box(M.stoneDark, [25.6, 1.1, 0.85], [35.8, 0, 0.425]);
  box(M.gap, [25.64, 0.07, 0.87], [35.8, 1.1, 0.425], { cast: false });
  box(M.stoneDark, [25.86, 0.16, 1.02], [35.8, 1.16, 0.425]);
  plane(M.soil, [25.2, 3.2], [35.8, 1.02, 2.45]);

  // the raised split-face limestone wall at the left, its top holding the
  // spiky bed, and the warm slit set in its left end
  box(M.stone, [11.6, 8.2, 1.0], [28.8, 0, 6.25]);
  box(M.gap, [11.64, 0.1, 1.02], [28.8, 8.1, 6.25], { cast: false });
  box(M.stone, [11.9, 0.26, 1.24], [28.8, 8.2, 6.25]);
  plane(M.soil, [11.2, 0.72], [28.8, 8.22, 6.25]);
  box(M.metal, [0.3, 4.0, 0.12], [23.75, 2.5, 5.77], { cast: false });
  box(M.led, [0.1, 3.7, 0.05], [23.75, 2.65, 5.7], { cast: false });
  glowSprite([23.75, 4.3, 5.4], 4.6, 0xffb066, 0.5);

  // the black basalt water wall, its long slot of light in a dark reveal
  box(M.stoneDark, [9.6, 6.8, 1.0], [40.0, 0, 4.85]);
  box(M.gap, [9.64, 0.1, 1.02], [40.0, 6.7, 4.85], { cast: false });
  box(M.stoneDark, [9.9, 0.24, 1.22], [40.0, 6.8, 4.85]);
  box(M.gap, [7.8, 0.44, 0.06], [40.0, 4.86, 4.34], { cast: false });
  box(M.metal, [8.1, 0.07, 0.1], [40.0, 5.3, 4.31], { cast: false });
  box(M.led, [7.6, 0.11, 0.07], [40.0, 5.05, 4.29], { cast: false });
  glowSprite([40.0, 5.1, 3.2], 10, 0xffb066, 0.5);

  // the dark planter stepped up at the right, carrying the cycads
  box(M.stoneDark, [5.2, 4.4, 2.2], [46.8, 0, 6.6]);
  box(M.gap, [5.24, 0.1, 2.22], [46.8, 4.3, 6.6], { cast: false });
  box(M.stoneDark, [5.5, 0.24, 2.5], [46.8, 4.4, 6.6]);
  plane(M.soil, [4.8, 1.8], [46.8, 4.42, 6.6]);

  // the small palms and cycads rising between the walls, as the render has them
  palm(35.6, 5.6, 4.4, 0.03, 1.0);
  palm(38.6, 5.5, 4.0, -0.04, 1.0);
  agave(36.8, 1.02, 5.4, 1.0);
  agave(40.4, 1.02, 5.3, 0.9);
  // the bed along the street: tall grasses, agaves and the small palms
  meadow([
    [24.8, 1.02, 2.6, 2.8, 2.4, 2.6], [28.0, 1.02, 3.0, 3.2, 2.2, 2.8],
    [31.4, 1.02, 2.4, 3.2, 2.0, 2.4], [34.8, 1.02, 3.0, 3.0, 2.2, 2.6],
    [38.2, 1.02, 2.2, 3.2, 2.0, 2.8], [41.6, 1.02, 3.0, 3.0, 2.2, 2.4],
    [45.0, 1.02, 2.6, 3.2, 2.4, 2.8], [47.8, 1.02, 3.0, 1.8, 2.0, 2.2],
    [26.4, 1.02, 1.6, 3.4, 1.0, 2.0], [33.0, 1.02, 1.5, 3.6, 1.0, 1.8],
    [40.0, 1.02, 1.5, 3.6, 1.0, 2.0], [46.0, 1.02, 1.6, 3.2, 1.0, 1.8],
  ], 2200);
  agave(25.2, 1.02, 3.0, 1.05);
  agave(27.8, 1.02, 3.4, 0.9);
  agave(30.6, 1.02, 2.8, 1.15);
  agave(34.4, 1.02, 2.0, 1.0);
  agave(37.6, 1.02, 3.4, 1.1);
  agave(41.2, 1.02, 2.6, 1.2);
  agave(44.0, 1.02, 3.4, 1.0);
  agave(47.0, 1.02, 2.8, 1.05);
  agave(48.4, 1.02, 3.5, 0.9);
  agave(23.8, 1.02, 3.4, 0.95);
  meadow([
    [24.8, 1.02, 2.6, 2.8, 2.4, 2.6], [28.0, 1.02, 3.0, 3.2, 2.2, 2.8],
    [31.4, 1.02, 2.4, 3.2, 2.0, 2.4], [34.8, 1.02, 3.0, 3.0, 2.2, 2.6],
    [38.2, 1.02, 2.2, 3.2, 2.0, 2.8], [41.6, 1.02, 3.0, 3.0, 2.2, 2.4],
    [45.0, 1.02, 2.6, 3.2, 2.4, 2.8], [47.8, 1.02, 3.0, 1.8, 2.0, 2.2],
    [26.4, 1.02, 1.6, 3.4, 1.0, 2.0], [33.0, 1.02, 1.5, 3.6, 1.0, 1.8],
    [40.0, 1.02, 1.5, 3.6, 1.0, 2.0], [46.0, 1.02, 1.6, 3.2, 1.0, 1.8],
  ], 900);
  meadow([
    [24.8, 1.02, 2.6, 2.8, 2.4, 3.0], [28.0, 1.02, 3.0, 3.2, 2.2, 3.1],
    [31.4, 1.02, 2.4, 3.2, 2.0, 2.8], [34.8, 1.02, 3.0, 3.0, 2.2, 2.9],
    [38.2, 1.02, 2.2, 3.2, 2.0, 3.1], [41.6, 1.02, 3.0, 3.0, 2.2, 2.8],
    [45.0, 1.02, 2.6, 3.2, 2.4, 3.1], [47.8, 1.02, 3.0, 1.8, 2.0, 2.6],
  ], 600, M.leafPlume);
  agave(25.6, 1.02, 2.4, 1.02);
  agave(29.2, 1.02, 3.2, 0.92);
  agave(32.6, 1.02, 2.6, 1.1);
  agave(36.2, 1.02, 3.2, 1.0);
  agave(39.8, 1.02, 2.6, 1.12);
  agave(43.0, 1.02, 3.3, 0.95);
  agave(46.0, 1.02, 2.8, 1.05);
  agave(48.2, 1.02, 3.4, 0.9);
  shrubPatch([
    [24.2, 1.0, 2.2, 0.55], [26.0, 1.0, 3.4, 0.66], [28.6, 1.0, 2.4, 0.6],
    [31.0, 1.0, 3.2, 0.7], [33.4, 1.0, 2.2, 0.62], [35.8, 1.0, 3.3, 0.7],
    [38.4, 1.0, 2.6, 0.66], [40.6, 1.0, 3.4, 0.58], [43.2, 1.0, 2.4, 0.7],
    [45.4, 1.0, 3.4, 0.64], [47.2, 1.0, 2.2, 0.6], [48.6, 1.0, 3.0, 0.52],
    [25.4, 1.0, 1.3, 0.48], [29.2, 1.0, 1.4, 0.52], [33.0, 1.0, 1.3, 0.5],
    [37.0, 1.0, 1.4, 0.55], [41.4, 1.0, 1.3, 0.5], [45.6, 1.0, 1.4, 0.5],
    [48.8, 1.0, 1.5, 0.45],
  ], M.leafDark);
  shrubPatch([
    [26.8, 1.0, 2.8, 0.42], [32.2, 1.0, 2.7, 0.46], [36.6, 1.0, 2.8, 0.44],
    [42.4, 1.0, 2.9, 0.46], [46.4, 1.0, 2.9, 0.42],
  ], M.leaf);
  // the ground cover spilling over the cap of the low wall into the footpath
  shrubPatch([
    [25.0, 1.28, 0.42, 0.3], [27.4, 1.28, 0.42, 0.32], [29.8, 1.28, 0.42, 0.28],
    [32.2, 1.28, 0.42, 0.3], [34.6, 1.28, 0.42, 0.32], [37.0, 1.28, 0.42, 0.28],
    [39.4, 1.28, 0.42, 0.3], [41.8, 1.28, 0.42, 0.32], [44.2, 1.28, 0.42, 0.3],
    [46.6, 1.28, 0.42, 0.28], [48.4, 1.28, 0.42, 0.26],
  ], M.leafLight);
  palm(24.4, 2.6, 3.2, 0.03, 1.0);
  palm(27.4, 3.0, 3.8, -0.04, 1.0);
  palm(36.9, 3.1, 4.4, 0.02, 1.0);
  palm(44.4, 3.2, 4.8, 0.04, 1.0);
  palm(47.2, 2.4, 4.2, -0.03, 1.0);

  // the spiky bed along the top of the limestone wall: agaves and low shrubs
  meadow([
    [28.8, 8.22, 6.25, 11.0, 0.52, 1.5], [28.8, 8.22, 6.0, 10.8, 0.3, 1.1],
  ], 260);
  for (const ax of [24.1, 25.4, 26.7, 27.9, 29.0, 30.2, 31.3, 32.5, 33.6, 34.3]) {
    agave(ax, 8.22, 6.25, 0.62 + (ax % 0.9) * 0.24);
  }
  agave(26.2, 1.02, 3.4, 0.8);
  agave(29.6, 1.02, 2.4, 0.86);
  agave(33.0, 1.02, 3.5, 0.78);
  agave(36.4, 1.02, 2.4, 0.9);
  agave(40.2, 1.02, 3.3, 0.82);
  agave(43.4, 1.02, 2.6, 0.86);
  palm(34.8, 3.3, 2.6, 0.04, 1.02);
  palm(39.4, 2.9, 3.0, -0.03, 1.02);
  palm(42.2, 3.4, 2.8, 0.02, 1.02);
  palm(46.2, 2.6, 3.4, -0.02, 1.02);
  shrubPatch([
    [24.8, 8.22, 6.3, 0.5], [26.8, 8.22, 6.2, 0.42], [28.8, 8.22, 6.3, 0.5],
    [30.8, 8.22, 6.2, 0.44], [32.8, 8.22, 6.3, 0.5], [34.3, 8.22, 6.2, 0.42],
  ], M.leaf);

  // the cycads and shrubs on the dark planter at the right
  palm(45.4, 6.6, 4.8, 0.03, 4.42);
  palm(48.0, 6.7, 5.2, -0.04, 4.42);
  agave(44.9, 4.42, 6.3, 0.9);
  agave(46.6, 4.42, 6.9, 0.85);
  agave(48.5, 4.42, 6.4, 0.8);
  shrubPatch([
    [46.2, 4.42, 6.6, 0.7], [47.8, 4.42, 7.0, 0.6], [45.0, 4.42, 7.0, 0.55],
  ], M.leaf);
  meadow([[46.8, 4.42, 6.5, 3.4, 1.2, 1.5]], 180);

  // the low concrete planter at the corner beside the steps, with its agave
  box(M.stoneDark, [1.2, 0.9, 1.2], [0.75, 0, 0.6]);
  agave(0.75, 0.9, 0.6, 0.72);
  solid(22.95, 49.2, 0.0, 8.4);
  glowSprite([26.4, 2.6, 2.4], 4, 0xffb066, 0.3);
  glowSprite([34.6, 2.8, 2.6], 5, 0xffb066, 0.28);
  glowSprite([43.0, 2.8, 2.6], 5, 0xffb066, 0.28);
  glowSprite([30.4, 8.6, 5.6], 6, 0xffb066, 0.24);
  glowSprite([45.8, 6.4, 5.8], 6, 0xffb066, 0.24);

  // leafy trees at the corners, palms down the corridors
  function tree(x, z, h = 18, spread = 6, baseY = 0) {
    const g = new THREE.Group();
    // the trunk is slim and forks low, with a flared foot at the ground
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.46, h * 0.4, 9), M.trunk);
    trunk.position.y = (h * 0.4) / 2;
    trunk.castShadow = true;
    g.add(trunk);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.8, 0.7, 9), M.trunk);
    foot.position.y = 0.35;
    foot.castShadow = true;
    g.add(foot);
    // four limbs fork out of the trunk and reach into the crown
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, spread * 0.7, 6), M.trunk);
      limb.position.set(Math.cos(a) * spread * 0.15, h * 0.38 + spread * 0.2, Math.sin(a) * spread * 0.15);
      limb.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      limb.castShadow = true;
      g.add(limb);
    }
    const blob = new THREE.IcosahedronGeometry(1, 1);
    // the crown: many small leaves over the limbs, so its silhouette breaks up
    // into foliage the way a real tree does, not a few heavy lumps
    const clumps = 150;
    for (let i = 0; i < clumps; i++) {
      const m = new THREE.Mesh(blob, i % 13 === 12 ? M.leafLight : (i % 3 ? M.leaf : M.leafDark));
      const a = (i / clumps) * Math.PI * 2 * 4.3 + rnd() * 0.8;
      const tier = Math.sqrt(rnd());
      const r = spread * (0.06 + 0.94 * tier) * 0.95;
      const dy = (rnd() - 0.44) * spread * 1.2;
      m.position.set(Math.cos(a) * r, h * 0.54 + spread * 0.36 + dy, Math.sin(a) * r);
      m.scale.set(spread * (0.055 + rnd() * 0.075), spread * (0.045 + rnd() * 0.06), spread * (0.055 + rnd() * 0.075));
      m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.castShadow = true;
      g.add(m);
    }
    g.position.set(x, baseY, z);
    scene.add(g);
    return g;
  }
  tree(-8.5, 12, 14, 5);
  tree(-6.4, -1.7, 9.8, 3.4, STREET_Y);     // the small street tree before the west neighbour
  tree(57, 22, 14, 4.6);
  tree(46.5, 84, 13, 4.6);
  tree(4.5, 74, 13, 4.4);
  palm(-6, 34, 13, 0.02);
  palm(55, 44, 12, -0.03);
  shrubPatch([[2, 0, 20, 1.2], [1.4, 0, 24, 0.9], [2.2, 0, 30, 1.3], [1.6, 0, 36, 1]], M.leafDark);
  shrubPatch([[45, 0, 70, 1.3], [47, 0, 62, 1.1], [44.4, 0, 58, 0.9], [47.4, 0, 74, 1.2]], M.leaf);

  /* the street runs on past the plot */
  for (let i = 0; i < 4; i++) {
    for (const sx of [-14 - i * 11, 62 + i * 11]) {
      tree(sx, -2.6, 13 + (i % 3) * 2, 4.4);
      // the tree stands in a pit, its soil held under an iron grate
      box(M.soil, [3.4, 0.05, 3.4], [sx, STREET_Y + 0.02, -2.6], { cast: false });
      for (let k = -3; k <= 3; k++) {
        box(M.metal, [3.6, 0.05, 0.09], [sx, STREET_Y + 0.05, -2.6 + k * 0.48], { cast: false });
        box(M.metal, [0.09, 0.05, 3.6], [sx + k * 0.48, STREET_Y + 0.055, -2.6], { cast: false });
      }
    }
  }

  /* the neighbours the approved render stands the house between: a pale modern
     villa with glass balconies on the west, and garden trees with a low white
     house behind them on the east */
  {
    const nx0 = -33, nx1 = -8, nz0 = 12, nz1 = 38, nh = 22;
    const nw = nx1 - nx0, nd = nz1 - nz0, ncx = (nx0 + nx1) / 2, ncz = (nz0 + nz1) / 2;
    const villaMat = M.conc.clone();
    villaMat.color.set(0xa9acac);
    box(villaMat, [nw, nh, nd], [ncx, 0, ncz]);
    for (const fy of [nh / 3, (nh * 2) / 3, nh]) {
      box(M.conc, [nw + 1.2, 0.57, nd + 2.2], [ncx, fy - 0.53, ncz - 0.9]);
    }
    for (const fy of [0, nh / 3, (nh * 2) / 3]) {
      // the glass bays with their white slabs and balcony rails
      box(M.glass, [nw * 0.56, 5.4, 0.16], [ncx - 2.2, fy + 1.0, nz0 - 0.1], { cast: false });
      box(M.glass, [nw * 0.22, 6.2, 0.16], [ncx + nw * 0.3, fy + 1.0, nz0 - 0.1], { cast: false });
      box(M.conc, [nw * 0.56 + 0.4, 0.18, 0.42], [ncx - 2.2, fy + 6.5, nz0 - 0.22], { cast: false });
      box(M.conc, [nw * 0.22 + 0.4, 0.18, 0.42], [ncx + nw * 0.3, fy + 7.3, nz0 - 0.22], { cast: false });
      if (fy > 0) {
        const rail = new THREE.Mesh(new THREE.PlaneGeometry(nw * 0.56, 3.0), M.rail);
        rail.position.set(ncx - 2.2, fy + 2.55, nz0 - 0.42);
        rail.rotation.y = Math.PI;
        rail.renderOrder = 2;
        scene.add(rail);
      }
    }
    // the slatted pergola over its roof
    for (let i = 0; i < 10; i++) {
      box(M.timber, [0.26, 0.5, 4.8], [nx0 + 1.6 + i * 1.55, nh + 0.1, nz0 - 1.2], { cast: false });
    }
    box(M.conc, [nw + 1.4, 0.3, 5.8], [ncx, nh + 0.6, nz0 - 1.2], { cast: false });

    // the low white house behind the garden trees to the east
    box(M.render, [17, 8.2, 13], [80, 0, 37]);
    box(M.render, [17.8, 0.5, 13.8], [80, 8.2, 37], { cast: false });
    box(M.render, [0.8, 0.5, 13.8], [72, 8.2, 37], { cast: false });
    box(M.render, [0.8, 0.5, 13.8], [88, 8.2, 37], { cast: false });
    box(M.render, [17.8, 0.5, 0.8], [80, 8.2, 30.6], { cast: false });
    box(M.render, [17.8, 0.5, 0.8], [80, 8.2, 43.4], { cast: false });
    box(M.render, [17.8, 0.3, 13.8], [80, 4.1, 37], { cast: false });
    box(M.glass, [5.4, 2.9, 0.16], [77, 2.4, 30.4], { cast: false });
    box(M.glass, [3.6, 2.5, 0.16], [84, 5.4, 30.4], { cast: false });
    box(M.glass, [0.16, 2.6, 4.6], [71.4, 5.4, 38], { cast: false });
  }
  tree(58.5, 4.0, 12, 4.4);
  tree(61, 28, 14, 5.2);
  tree(51, 44, 13, 4.6);
  tree(64, 12, 13, 4.4);

  /* the parked car at the kerb in front of the west neighbour */
  {
    const car = new THREE.Group();
    const paint = M.railSteel.clone();
    paint.name = 'carPaint';
    paint.color.set(0x4d555c);
    paint.roughness = 0.52;
    box(paint, [14.2, 2.2, 5.8], [0, 0.95, 0], { parent: car });
    box(paint, [9.6, 1.5, 5.4], [0.6, 3.1, 0], { parent: car });
    box(M.glass, [8.2, 1.2, 5.44], [0.6, 3.25, 0], { parent: car, cast: false });
    box(paint, [8.8, 0.22, 5.5], [0.6, 4.58, 0], { parent: car });
    // the lamps at its corners and the silver at its foot
    box(M.led, [0.1, 0.4, 2.4], [7.08, 1.3, 0], { parent: car, cast: false });
    box(M.metal, [1.4, 0.5, 5.3], [-6.6, 1.5, 0], { parent: car, cast: false });
    for (const wx of [-4.6, 4.6]) {
      for (const wz of [-2.85, 2.85]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.7, 14), M.stoneDark);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 1.25, wz);
        car.add(wheel);
      }
    }
    box(M.led, [0.12, 0.5, 2.6], [7.02, 1.5, 0], { parent: car, cast: false });
    car.position.set(-8.5, STREET_Y, -6.6);
    scene.add(car);
  }

  /* ------------------------------------------------------------- the house */
  const house = new THREE.Group();
  scene.add(house);

  function hbox(mat, size, pos, opts = {}) {
    return box(mat, size, pos, { ...opts, parent: house });
  }

  function slab(x0, x1, z0, z1, y, mat = M.renderSoft, t = 0.9) {
    hbox(mat, [x1 - x0, t, z1 - z0], [(x0 + x1) / 2, y - t, (z0 + z1) / 2]);
  }

  slab(A.x0 - 0.4, B.x1 + 0.4, 12.4, C.z1 + 0.4, L.f1, M.renderSoft, 1.1);
  slab(A.x0 - 0.3, B.x1 + 0.3, 12.8, C.z1 + 0.3, L.f2, M.renderSoft, 1.0);
  slab(A.x0 - 0.6, B.x1 + 0.6, 12.2, C.z1 + 0.6, L.roof + 0.02, M.render, 1.22);
  hbox(M.stoneDark, [B.x1 - A.x0 + 1.4, 0.6, C.z1 - 12.6], [(A.x0 + B.x1) / 2, -0.6, (12.6 + C.z1) / 2], { cast: false });

  /* ---- volume A: plastered mass on the left */
  const aHoles = (balconyDoor, upper = false) => [
    { x0: upper ? 3.0 : 2.0, x1: upper ? 6.6 : 7.4, y0: 2.4, y1: 9.6, transom: true },
    { x0: upper ? 8.0 : 8.6, x1: upper ? 12.6 : 13.4, y0: balconyDoor ? 0.2 : 2.4, y1: 9.6, door: balconyDoor },
    { x0: 14.6, x1: 20.4, y0: 0.3, y1: 9.6, dark: !upper },
  ];
  frontWall(A.x0, A.z0, L.gf, { w: A.x1 - A.x0, h: L.f1, mat: M.render, holes: aHoles(false), litAll: true });
  frontWall(A.x0, A.z0 - 1.5, L.f1, { w: A.x1 - A.x0, h: L.f2 - L.f1, mat: M.darkPanel, holes: aHoles(true, true), litAll: true });
  frontWall(A.x0, A.z0 - 1.5, L.f2, { w: A.x1 - A.x0, h: L.roof - L.f2, mat: M.darkPanel, holes: aHoles(true, true), litAll: true });

  const gapMat = M.gap;
  const floorLine = (x0, x1, y, z) => hbox(gapMat, [x1 - x0, 0.16, 0.1], [(x0 + x1) / 2, y - 0.08, z], { cast: false });
  floorLine(A.x0, A.x1, L.f1, A.z0 - 1.54);
  floorLine(A.x0, A.x1, L.f2, A.z0 - 1.54);
  floorLine(B.x0, B.x1, L.f1, B.z0 - 0.05);
  floorLine(B.x0, B.x1, L.f2, B.z0 - 0.05);

  hbox(M.conc, [A.x1 - A.x0 + 0.1, 3.2, 0.4], [(A.x0 + A.x1) / 2, L.f1 - 3.2, A.z0 - 0.25], { cast: false });

  /* ---- the concrete frame and the teak screens of the left block, as the
     approved render builds it: a white concrete frame round the dark panel
     tower, a wide teak screen over the middle bay, a narrow screen beside the
     right window, and the concrete portal over the ground floor with its
     warm downlights */
  hbox(M.conc, [1.35, L.roof + 3.35, 0.95], [4.7, 0, 13.1]);
  hbox(M.conc, [1.35, L.roof + 3.35, 0.95], [25.3, 0, 13.1]);
  hbox(M.conc, [22.0, 3.35, 0.95], [15.0, L.roof, 13.1]);
  hbox(gapMat, [20.6, 0.1, 0.06], [15.0, L.roof - 0.1, 12.61], { cast: false });
  hbox(M.conc, [22.0, 1.15, 1.8], [15.0, 9.85, 14.15]);
  for (const px of [7.0, 10.4, 13.8, 17.2, 20.6]) {
    hbox(M.metal, [0.46, 0.12, 0.46], [px, 9.73, 14.2], { cast: false });
    hbox(M.led, [0.34, 0.06, 0.34], [px, 9.67, 14.2], { cast: false });
    glowSprite([px, 9.3, 14.2], 4.6, 0xffc48a, 0.75);
  }
  hbox(M.darkPanel, [6.6, 21.8, 0.16], [14.5, 12.35, 13.28]);
  slatScreen({ w: 6.6, h: 21.8, x: 14.5, y: 12.35, z: 13.12, count: 19, size: [0.26, 0.34] });
  hbox(M.darkPanel, [3.0, 22.2, 0.16], [23.1, 12.3, 13.28]);
  slatScreen({ w: 3.0, h: 22.2, x: 23.1, y: 12.3, z: 13.12, count: 10, size: [0.18, 0.34] });

  /* ---- volume B: split-face stone on the right, timber entry */
  // the ground floor of the right mass is travertine flush under the
  // balconies, as the render builds it, with the lit slit behind the
  // double-height teak screen and the low windows either side of the entry
  frontWall(B.x0, 13, L.gf, {
    w: 4.8, h: L.f1, mat: M.trav, litAll: true, holes: [
      { x0: 3.0, x1: 4.2, y0: 1.0, y1: 8.6 },                        // the lit slit behind the teak screen
    ],
  });
  frontWall(35.8, 13, L.gf, {
    w: B.x1 - 35.8, h: L.f1, mat: M.trav, litAll: true, holes: [
      { x0: 2.5, x1: 6.5, y0: 3.0, y1: 7.4, transom: true },          // the low wide window
      { x0: 7.9, x1: 9.5, y0: 3.0, y1: 7.4 },                          // the narrow window beside it
    ],
  });
  // the way in: set back behind the porch and its teak screen
  frontWall(30.7, 20, L.gf, {
    w: 5.0, h: L.f1, mat: M.trav, litAll: true, holes: [
      { x0: 0.35, x1: 4.85, y0: 0.05, y1: 9.5, open: true },
    ],
  });
  hbox(M.conc, [0.7, L.f1, 7.2], [30.95, 0, 16.4]);
  hbox(M.conc, [0.7, L.f1, 7.2], [35.55, 0, 16.4]);
  // the timber screen at the entry, left open around its doorway
  hbox(M.timber, [0.25, 9.2, 0.3], [31.425, 0.2, 19.2]);
  hbox(M.timber, [0.65, 9.2, 0.3], [34.875, 0.2, 19.2]);
  hbox(M.timber, [3.9, 1.8, 0.3], [33.25, 7.6, 19.2]);
  hbox(M.led, [0.14, 8.2, 0.1], [35.05, 0.6, 18.98], { cast: false });
  // the wash under the entry head: the porch reads lit from the street
  hbox(M.led, [3.6, 0.09, 0.1], [33.25, 7.52, 19.02], { cast: false });

  const bHoles = (door) => [
    { x0: 7.0, x1: 12.4, y0: 2.4, y1: 9.6, transom: true },
    { x0: 13.6, x1: 17.6, y0: door ? 0.2 : 2.4, y1: 9.6, door },
    { x0: 18.6, x1: 19.8, y0: 2.4, y1: 9.6 },
  ];
  frontWall(B.x0, B.z0, L.f1, {
    w: B.x1 - B.x0, h: L.f2 - L.f1, mat: M.trav, litAll: true, holes: [
      { x0: 3.0, x1: 4.2, y0: 1.2, y1: 8.8 },                     // the lit slit behind the teak screen
      { x0: 7.0, x1: 12.4, y0: 1.0, y1: 9.4, transom: true },      // the big window over the balcony
      { x0: 14.6, x1: 15.9, y0: 1.0, y1: 9.2 },                    // the tall narrow window beside it
    ],
  });
  /* ---- the top floor of the right mass is the loggia the render holds open:
     a slate frame round a recess lined in teak, its ceiling washed by two
     coves of warm light, the teak wall with its lit slit at the left, the wide
     teak screen beside it, the wide window in its black frame, and the white
     plaster pier standing full height at the far end of the balcony */
  const yT = L.f2, yR = L.roof;
  const yC = 32.4;                              // the teak ceiling of the loggia
  const zF = 13.05, zB = 16.75;                  // its open front and recessed wall
  // the slate frame: the return at the left, the head over the opening and the
  // cheek that closes the recess on its right
  hbox(M.darkStone, [1.0, yR - yT, 0.85], [26.5, yT, zF]);
  hbox(M.darkStone, [15.8, 2.5, 0.85], [34.9, yR - 2.5, zF]);
  hbox(M.gap, [15.4, 0.1, 0.12], [34.9, yR - 2.56, zF - 0.42], { cast: false });
  hbox(M.darkStone, [0.8, yC - yT, zB - zF + 0.2], [41.4, yT, (zF + zB) / 2 - 0.1]);
  // the wall at the back of the loggia: teak at the left, its lit slit in a
  // black frame, the wide screen of teak battens, the wide window in its
  // black frame, and the slate return at the right
  hbox(M.timber, [3.4, yC - yT + 0.2, 0.35], [28.7, yT, zB]);
  hbox(M.glassWarm, [1.15, 6.7, 0.1], [28.6, 24.5, zB - 0.22], { cast: false });
  hbox(M.metal, [0.16, 7.2, 0.3], [27.9, 24.2, zB - 0.02], { cast: false });
  hbox(M.metal, [0.16, 7.2, 0.3], [29.3, 24.2, zB - 0.02], { cast: false });
  hbox(M.metal, [1.5, 0.18, 0.3], [28.6, 24.0, zB - 0.02], { cast: false });
  hbox(M.metal, [1.5, 0.18, 0.3], [28.6, 31.4, zB - 0.02], { cast: false });
  hbox(M.darkPanel, [3.8, yC - yT + 0.2, 0.35], [32.7, yT, zB]);
  slatScreen({ w: 3.6, h: yC - yT, x: 32.7, y: yT + 0.1, z: zB - 0.26, count: 14, size: [0.22, 0.24] });
  hbox(M.glassWarm, [5.4, 8.0, 0.1], [37.5, 24.2, zB - 0.22], { cast: false });
  hbox(M.metal, [0.22, 8.3, 0.32], [34.7, 24.05, zB - 0.04], { cast: false });
  hbox(M.metal, [0.22, 8.3, 0.32], [40.3, 24.05, zB - 0.04], { cast: false });
  hbox(M.metal, [5.8, 0.22, 0.32], [37.5, 24.05, zB - 0.04], { cast: false });
  hbox(M.metal, [5.8, 0.22, 0.32], [37.5, 32.15, zB - 0.04], { cast: false });
  for (const mx of [35.8, 37.2, 38.6]) hbox(M.metal, [0.14, 8.0, 0.24], [mx, 24.2, zB - 0.08], { cast: false });
  hbox(M.timber, [1.6, yC - yT + 0.2, 0.35], [41.1, yT, zB]);
  hbox(M.darkStone, [2.1, yC - yT + 0.2, 0.35], [42.95, yT, zB]);
  // the ceiling of the loggia, lined in teak, and the two coves of light in it
  hbox(M.timber, [15.4, 0.22, zB - zF + 0.1], [34.9, yC, (zF + zB) / 2 - 0.05], { cast: false });
  hbox(M.metal, [15.0, 0.07, 0.18], [34.9, yC - 0.03, zF + 0.86], { cast: false });
  hbox(M.led, [14.4, 0.08, 0.09], [34.9, yC - 0.08, zF + 0.86], { cast: false });
  hbox(M.led, [14.4, 0.08, 0.09], [34.9, yC - 0.06, zB - 0.66], { cast: false });
  glowSprite([31.0, yC - 0.6, zF + 1.6], 4.6, 0xffb45f, 0.6);
  glowSprite([37.6, yC - 0.6, zF + 1.6], 4.6, 0xffb45f, 0.6);
  glowSprite([36.8, 27.6, zB - 0.8], 7.0, 0xffb45f, 0.3);
  // the rooms behind the slit and the window, lit as the render lights them
  lit.push({ g: house, x: 28.6, y: 28.0, z: -(zB - 0.34), w: 1.1, h: 6.5, k: 1 });
  lit.push({ g: house, x: 37.5, y: 28.2, z: -(zB - 0.34), w: 5.1, h: 7.7, k: 0 });

  // the white plaster pier stands full height at the end, its slit window set
  // in its face above the planter on the balcony floor
  hbox(M.render, [2.6, yR - yT, 0.25], [43.1, yT, zF]);
  hbox(M.render, [0.4, yR - yT, 0.25], [45.6, yT, zF]);
  hbox(M.render, [1.0, 2.4, 0.25], [44.9, yT, zF]);
  hbox(M.render, [1.0, yR - yT - 9.0, 0.25], [44.9, yT + 9.0, zF]);
  hbox(M.glassWarm, [0.66, 6.3, 0.08], [44.9, 25.9, zF - 0.18], { cast: false });
  hbox(M.metal, [0.12, 6.6, 0.18], [44.58, 25.75, zF - 0.24], { cast: false });
  hbox(M.metal, [0.12, 6.6, 0.18], [45.22, 25.75, zF - 0.24], { cast: false });
  hbox(M.metal, [0.76, 0.12, 0.18], [44.9, 25.75, zF - 0.24], { cast: false });
  hbox(M.metal, [0.76, 0.12, 0.18], [44.9, 32.2, zF - 0.24], { cast: false });
  hbox(M.stoneDark, [2.8, 1.5, 1.3], [43.4, yT, 12.35]);
  shrubPatch([[43.4, yT + 1.5, 12.35, 0.85]], M.leaf);

  /* ---- the right block as the render builds it: the slate band that caps
     the first floor, the teak screen behind its balcony, and the warm coves
     under the bands */
  hbox(M.darkStone, [20.0, 1.5, 1.15], [36.0, 21.9, 12.95]);
  hbox(M.led, [18.6, 0.09, 0.12], [36.0, 21.78, 12.45], { cast: false });
  glowSprite([29, 22.2, 11.8], 7, 0xffb066, 0.4);
  glowSprite([36, 22.2, 11.8], 7, 0xffb066, 0.36);
  glowSprite([43, 22.2, 11.8], 7, 0xffb066, 0.4);
  // the teak screen behind the first-floor balcony, at the left of the floor
  hbox(M.darkPanel, [6.6, 9.6, 0.16], [29.5, 12.2, 12.82]);
  slatScreen({ w: 6.6, h: 9.6, x: 29.5, y: 12.2, z: 12.66, count: 17, size: [0.26, 0.32] });
  // the warm vertical line along the edge of the teak screen
  hbox(M.led, [0.09, 20.8, 0.1], [32.95, 12.4, 12.7], { cast: false });
  glowSprite([33.0, 18, 12.2], 8, 0xffa858, 0.24);

  // the timber panel that runs the full height beside the entry
  hbox(M.stoneDark, [4.8, L.roof, 0.42], [28.9, 0, 12.88]);
  slatScreen({ w: 4.4, h: L.roof - 0.4, x: 28.9, y: 0.2, z: 12.6, count: 15, size: [0.24, 0.42] });
  // the warm line the render runs the full height each side of the teak tower
  for (const lx of [26.72, 31.08]) {
    hbox(M.led, [0.12, L.roof - 1.4, 0.12], [lx, 0.7, 12.5], { cast: false });
  }

  // glazed slot between the two masses
  hbox(M.glass, [1.5, L.roof - 0.6, 0.2], [25.2, 0.3, 14.4], { cast: false });
  for (let i = 0; i <= 6; i++) {
    hbox(M.metal, [1.62, 0.13, 0.34], [25.2, 0.3 + i * ((L.roof - 0.9) / 6), 14.32], { cast: false });
  }

  /* ---- volume C: the rear mass */
  backWall(C.x1, C.z1, L.gf, {
    w: C.x1 - C.x0, h: L.f1, mat: M.ground, holes: [
      { x0: 8, x1: 13, y0: 2.4, y1: 9.4, transom: true },
      { x0: 20, x1: 25, y0: 2.4, y1: 9.4 },
      { x0: 27, x1: 30, y0: 0.2, y1: 9.4, door: true, open: true },   // the rear door
      { x0: 32, x1: 37, y0: 2.4, y1: 9.4 },
    ],
  });
  for (const [y, h] of [[L.f1, L.f2 - L.f1], [L.f2, L.roof - L.f2]]) {
    backWall(C.x1, C.z1, y, {
      w: C.x1 - C.x0, h, mat: M.render, holes: [
        { x0: 8, x1: 13, y0: 2.4, y1: 9.4, transom: true },
        { x0: 20, x1: 25, y0: 2.4, y1: 9.4 },
        { x0: 32, x1: 37, y0: 2.4, y1: 9.4 },
      ],
    });
  }

  /* ---- side walls
     Built floor by floor, the way the front and rear are, with every hole in
     its own floor. Each side face butts against the front and rear walls and
     against the front overhang, so no two walls share a face and the west
     elevation opens its windows like the rest of the house. */
  for (const [y, h, zFront, zCheek] of [
    [L.gf, L.f1, A.z0 + L.wall, 20 + L.wall],
    [L.f1, L.f2 - L.f1, A.z0 - 1.5 + L.wall, B.z0 + L.wall],
    [L.f2, L.roof - L.f2, A.z0 - 1.5 + L.wall, B.z0 + L.wall],
  ]) {
    sideWall({
      x: A.x0, face: 'west', z0: zFront, z1: C.z1 - L.wall, y0: y, mat: M.render,
      spec: { h, holes: [
        { z0: 20, z1: 26, y0: 2.6, y1: 9.4 },
        { z0: 32, z1: 37, y0: 2.6, y1: 9.4 },
        { z0: 52, z1: 58, y0: 2.6, y1: 9.4 },
        { z0: 66, z1: 72, y0: 2.6, y1: 9.4 },
      ] },
    });
    sideWall({
      x: B.x1, face: 'east', z0: zCheek, z1: 46, y0: y, mat: M.stone,
      spec: { h, holes: [
        { z0: 24, z1: 31, y0: 2.5, y1: 9.4 },
        { z0: 36, z1: 42, y0: 2.5, y1: 9.4 },
      ] },
    });
    sideWall({
      x: B.x1, face: 'east', z0: 46, z1: C.z1 - L.wall, y0: y, mat: M.render,
      spec: { h, holes: [
        { z0: 52, z1: 58, y0: 2.5, y1: 9.4 },
        { z0: 66, z1: 72, y0: 2.5, y1: 9.4 },
      ] },
    });
  }

  // B's ground floor is set back, so close the volume at its west cheek
  hbox(M.stone, [0.8, L.f1, 7.2], [B.x0 + 0.4, 0, 16.4], { cast: false });

  /* ------------------------------------------- the ground floor walls, for walking
     The house no longer stands as one solid block: the outer walls are runs at
     their real thickness, and the two doors — the entry under the timber screen
     and the rear door — are the ways in. */
  const WALL_TOP = L.f1;
  solid(A.x0, A.x1, A.z0, A.z0 + 0.8, 0, WALL_TOP);             // front, left mass
  solid(B.x0, 30.7, 13, 13.8, 0, WALL_TOP);                       // front, flush under the balconies
  solid(35.8, B.x1, 13, 13.8, 0, WALL_TOP);
  solid(30.6, 31.0, 13, 20.8, 0, WALL_TOP);                       // the porch west pier
  solid(35.5, 35.9, 13, 20.8, 0, WALL_TOP);                       // the porch east pier
  solid(30.7, 31.2, 20, 20.8, 0, WALL_TOP);                       // front, left of the entry
  solid(35.4, 35.8, 20, 20.8, 0, WALL_TOP);                       // front, right of the entry
  solid(A.x0, A.x0 + 0.8, A.z0, C.z1, 0, WALL_TOP);              // west side
  solid(B.x1 - 0.8, B.x1, 20, C.z1, 0, WALL_TOP);                // east side
  solid(A.x0, 16, C.z1 - 0.8, C.z1, 0, WALL_TOP);                // rear, left of the rear door
  solid(19, B.x1, C.z1 - 0.8, C.z1, 0, WALL_TOP);                // rear, right of the rear door
  solid(B.x0, B.x0 + 0.8, 12.6, 20, 0, WALL_TOP);                // the cheek the porch leans on
  solid(30.6, 31.3, 12.8, 20, 0, WALL_TOP);                      // the porch piers
  solid(35.2, 35.9, 12.8, 20, 0, WALL_TOP);
  solid(25.9, 26.4, A.z0, 20.8, 0, WALL_TOP);                    // the left mass against the porch
  solid(31.3, 31.55, 19.0, 19.4, 0, 9.4);                        // the screen beside the entry door
  solid(34.55, 35.2, 19.0, 19.4, 0, 9.4);
  hbox(M.stone, [0.7, L.f1, 4.6], [26.05, 0, 17.7]);             // the porch's west cheek

  /* --------------------------------------------- ground floor: rooms and doors */
  const IH = 10.9;      // the underside of the slab over the ground floor
  const DH = 7.4;       // the clear height of every doorway
  // the sky around the house is the bounce light inside it: the walls and floors take a share of it
  const wallIn = new THREE.MeshStandardMaterial({ color: 0xe9e3d7, roughness: 0.95, metalness: 0, envMapIntensity: 0.75 });
  const floorIn = new THREE.MeshStandardMaterial({ map: tx.paving, color: 0xfff4e4, roughness: 0.78, metalness: 0, envMapIntensity: 1.1 });
  const casing = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.62, metalness: 0 });

  /* an interior wall with its doorways left open under a lintel */
  function wallRun(axis, at, a0, a1, gaps = [], t = 0.4) {
    const piece = (p0, p1, y0, stops) => {
      if (p1 - p0 < 0.05 || IH - y0 < 0.05) return;
      const mid = (p0 + p1) / 2;
      if (axis === 'x') {
        hbox(wallIn, [p1 - p0, IH - y0, t], [mid, y0, at], { cast: false });
        // a skirting along the foot of the wall, on both faces
        if (stops) hbox(casing, [p1 - p0, 0.42, t + 0.1], [mid, 0, at], { cast: false });
        if (stops) solid(p0, p1, at - t / 2, at + t / 2, y0, IH);
      } else {
        hbox(wallIn, [t, IH - y0, p1 - p0], [at, y0, mid], { cast: false });
        if (stops) hbox(casing, [t + 0.1, 0.42, p1 - p0], [at, 0, mid], { cast: false });
        if (stops) solid(at - t / 2, at + t / 2, p0, p1, y0, IH);
      }
    };
    let c = a0;
    for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) {
      piece(c, g0, 0, true);
      piece(g0, g1, DH, false);     // the lintel over the doorway
      c = g1;
    }
    piece(c, a1, 0, true);
  }

  /* a hinged door in a doorway: its hinge sits at `at`, the leaf runs along
     `run` when shut, and `s` says which side it swings to when open */
  function door({ at, run, s = 1, w = 2.8, h = DH, label }) {
    const [hx, hz] = at;
    const [dx, dz] = run;
    const yaw = Math.atan2(-dz, dx);
    const g = new THREE.Group();
    g.position.set(hx, 0, hz);
    g.rotation.y = yaw;
    g.userData.batchRoot = true;          // it swings on its hinge

    box(M.timber, [w, h, 0.15], [w / 2, 0.03, 0], { parent: g, cast: false });
    box(M.glassWarm, [0.55, h * 0.62, 0.09], [w * 0.3, h * 0.2, 0.09], { parent: g, cast: false });
    box(M.metal, [0.11, 1.0, 0.16], [w - 0.3, 3.3, 0.12], { parent: g, cast: false });
    scene.add(g);

    // architrave: jambs, head, in the plane of the wall
    const alongX = dx !== 0;
    const jamb = (px, pz) => hbox(casing,
      alongX ? [0.16, h + 0.12, 0.62] : [0.62, h + 0.12, 0.16], [px, 0, pz], { cast: false });
    jamb(hx - dx * 0.08, hz - dz * 0.08);
    jamb(hx + dx * (w + 0.08), hz + dz * (w + 0.08));
    hbox(casing, alongX ? [w + 0.16, 0.16, 0.62] : [0.62, 0.16, w + 0.16],
      [hx + dx * (w / 2), h, hz + dz * (w / 2)], { cast: false });
    // a stone threshold across the foot of the doorway
    hbox(M.stone, alongX ? [w, 0.07, 0.5] : [0.5, 0.07, w],
      [hx + dx * (w / 2), 0.02, hz + dz * (w / 2)], { cast: false });

    const ex = hx + dx * w, ez = hz + dz * w;
    const c = alongX
      ? { x0: Math.min(hx, ex), x1: Math.max(hx, ex), z0: hz - 0.16, z1: hz + 0.16 }
      : { x0: hx - 0.16, x1: hx + 0.16, z0: Math.min(hz, ez), z1: Math.max(hz, ez) };
    c.y0 = 0;
    c.y1 = h;
    c.open = false;
    colliders.push(c);

    doors.push({
      leaves: [{ g, yaw, s }], t: 0, target: 0, collider: c, label,
      x: hx + dx * (w / 2), z: hz + dz * (w / 2), reach: w / 2 + 1.9,
    });
  }

  function floorAt(x0, x1, z0, z1) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorIn);
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, 0.07, (z0 + z1) / 2);   // clear of the top of the soil
    p.receiveShadow = true;
    scene.add(p);
  }

  /* a pendant over each room: a shade on a rod, and the light it throws */
  function roomLight(x, z, lit = true) {
    const drop = 2.0;
    hbox(M.metal, [0.05, drop, 0.05], [x, IH - drop, z], { cast: false });
    const shadeMat = M.metal.clone();
    shadeMat.side = THREE.DoubleSide;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 1.15, 0.75, 16, 1, true), shadeMat);
    shade.position.set(x, IH - drop - 0.2, z);
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), M.led);
    bulb.position.set(x, IH - drop - 0.5, z);
    scene.add(bulb);

    if (lit) {
      const l = new THREE.PointLight(0xffd0a0, 60, 52, 0.82);
      l.position.set(x, IH - drop - 0.6, z);
      scene.add(l);
    }
  }

  floorAt(4.8, 26.0, 15.8, 46.2);
  floorAt(26.0, 45.2, 20.8, 46.2);
  floorAt(4.8, 45.2, 46.2, 79.2);

  // front-left block: bedroom, its bath, and the lounge behind them
  wallRun('z', 20.6, 15.8, 29.6, [[22.0, 24.8]]);
  wallRun('x', 29.8, 4.8, 25.8, [[8.4, 11.2]]);

  // the wall down the middle of the plan, with the two doors that cross it
  wallRun('z', 26.0, 20.8, 73.0, [[32.0, 34.8], [51.0, 53.8]]);

  // front-right block: foyer, corridor, kitchen and dining
  wallRun('x', 31.2, 26.2, 45.2, [[33.0, 35.8]]);
  wallRun('x', 36.6, 26.2, 45.2, [[29.4, 32.2], [39.4, 42.2]]);
  wallRun('z', 36.4, 36.8, 45.6);

  // rear block: lounge and kitchen, the two bedrooms, and the corridor along the garden
  wallRun('x', 46.2, 4.8, 45.2, [[12.0, 14.8], [39.4, 42.2]]);
  wallRun('x', 60.4, 26.2, 45.2, [[30.0, 32.8]]);
  wallRun('x', 61.4, 4.8, 25.8, [[10.0, 12.8]]);
  wallRun('x', 73.0, 4.8, 45.2, [[10.0, 12.8], [30.0, 32.8]]);

  door({ at: [31.55, 19.2], run: [1, 0], s: -1, w: 3.0, label: 'the entry door' });
  door({ at: [16.0, 79.6], run: [1, 0], s: 1, w: 3.0, label: 'the rear door' });
  door({ at: [8.4, 29.8], run: [1, 0], s: -1, label: 'the bedroom door' });
  door({ at: [20.6, 22.0], run: [0, 1], s: -1, label: 'the bath door' });
  door({ at: [26.0, 32.0], run: [0, 1], s: -1, label: 'the corridor door' });
  door({ at: [33.0, 31.2], run: [1, 0], s: 1, label: 'the foyer door' });
  door({ at: [29.4, 36.6], run: [1, 0], s: -1, label: 'the kitchen door' });
  door({ at: [39.4, 36.6], run: [1, 0], s: -1, label: 'the dining room door' });
  door({ at: [39.4, 46.2], run: [1, 0], s: -1, label: 'door to the rear kitchen' });
  door({ at: [12.0, 46.2], run: [1, 0], s: 1, label: 'door to the rear lounge' });
  door({ at: [26.0, 51.0], run: [0, 1], s: 1, label: 'rear kitchen door' });
  door({ at: [30.0, 60.4], run: [1, 0], s: -1, label: 'rear bedroom door' });
  door({ at: [10.0, 61.4], run: [1, 0], s: -1, label: 'the rear bedroom door' });
  door({ at: [10.0, 73.0], run: [1, 0], s: 1, label: 'rear bedroom door' });
  door({ at: [30.0, 73.0], run: [1, 0], s: 1, label: 'rear bedroom door' });

  // the vehicle gate, its two leaves on their hinges
  const gateCollider = { x0: 6.2, x1: 18.1, z0: 0.15, z1: 0.75, y0: 0, y1: 6.6, open: false };
  colliders.push(gateCollider);
  doors.push({
    leaves: [{ g: gateL, yaw: 0, s: -1 }, { g: gateR, yaw: 0, s: 1 }],
    t: 0, target: 0, collider: gateCollider, label: 'the vehicle gate',
    x: 12.15, z: 0.4, reach: 6.4,
  });

  /* --------------------------------------------- the rooms, furnished to scale
     Every room off the plans is laid out here with the bed, the sofa, the table
     or the counter it is drawn with, so walking in reads as a house and not a shell. */
  const F = {
    linen: new THREE.MeshStandardMaterial({ color: 0xdcd3c2, roughness: 0.95, metalness: 0 }),
    wool: new THREE.MeshStandardMaterial({ color: 0x7b6d5a, roughness: 1, metalness: 0 }),
    rug: new THREE.MeshStandardMaterial({ color: 0x6d5c48, roughness: 1, metalness: 0 }),
    oak: new THREE.MeshStandardMaterial({ map: tx.timber, color: 0xcfa87c, roughness: 0.58, metalness: 0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x27211c, roughness: 0.86, metalness: 0 }),
    top: new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.3, metalness: 0.05 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xa98544, roughness: 0.34, metalness: 0.9 }),
    // a lamp shade glows from its bulb
    shade: new THREE.MeshStandardMaterial({ color: 0xf4e6cc, emissive: 0xffb066, emissiveIntensity: 0.8, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
    // art on the walls: three small canvases, quiet in the evening rooms
    art: [
      ['#c9b091', '#8b6a4a', '#3d3327', '#d9c7a8', '#7a3f22'],
      ['#b9b3a4', '#6d7d82', '#2f3434', '#d8cdb8', '#a1653a'],
      ['#d6c6a8', '#9d7c56', '#5a4a3a', '#ece0c8', '#3f5b5e'],
    ].map((p) => {
      const tex = canvasTex(128, (ctx, s) => {
        ctx.fillStyle = p[0]; ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = p[1]; ctx.fillRect(0, s * 0.55, s, s * 0.45);
        ctx.fillStyle = p[2]; ctx.fillRect(s * 0.12, s * 0.16, s * 0.45, s * 0.5);
        ctx.fillStyle = p[3]; ctx.fillRect(s * 0.55, s * 0.1, s * 0.3, s * 0.62);
        ctx.fillStyle = p[4]; ctx.beginPath(); ctx.arc(s * 0.32, s * 0.42, s * 0.16, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(255,250,240,.12)'; ctx.fillRect(0, 0, s, s * 0.16);
      });
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0 });
    }),
  };

  /* a framed picture on an interior wall, face turned by `rot` */
  function art(x, y, z, rot, w = 2.6, h = 1.9, k = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    box(F.dark, [w + 0.28, h + 0.28, 0.14], [0, y - h / 2 - 0.14, 0.07], { parent: g, cast: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), F.art[k % F.art.length]);
    p.position.set(0, y, 0.145);
    g.add(p);
    house.add(g);
    return g;
  }

  function part(g, mat, size, [px, py, pz]) {
    return box(mat, size, [px, py, pz], { parent: g, cast: false });
  }
  function groupAt(x, z, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    house.add(g);
    return g;
  }

  function bed(x, z, rot) {
    const g = groupAt(x, z, rot);
    part(g, F.oak, [5.2, 1.2, 6.8], [0, 0, 3.4]);
    part(g, F.linen, [5.0, 0.7, 6.2], [0, 1.2, 3.6]);
    part(g, F.dark, [5.2, 3.6, 0.26], [0, 0, 0.13]);
    part(g, F.wool, [3.0, 0.2, 2.3], [0, 1.9, 5.5]);
    for (const bx of [-1.2, 1.2]) part(g, F.linen, [2.0, 0.42, 1.3], [bx, 1.9, 1.5]);
    for (const bx of [-3.4, 3.4]) {
      part(g, F.oak, [1.3, 1.6, 1.4], [bx, 0, 0.85]);
      part(g, F.brass, [0.4, 0.7, 0.05], [bx, 2.1, 1.0]);
      // the lamp standing on the nightstand, its shade lit from within
      part(g, F.brass, [0.1, 0.9, 0.1], [bx, 1.6, 0.75]);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 0.52, 10, 1, true), F.shade);
      shade.position.set(bx, 2.86, 0.75);
      g.add(shade);
    }
  }

  function sofa(x, z, rot, w = 8) {
    const g = groupAt(x, z, rot);
    const n = Math.max(2, Math.round(w / 3));
    const cw = (w - 1.2) / n;
    part(g, F.wool, [w, 1.4, 2.9], [0, 0, 1.45]);
    part(g, F.wool, [w, 1.5, 0.55], [0, 1.4, 0.28]);
    for (const sx of [-w / 2 + 0.3, w / 2 - 0.3]) part(g, F.wool, [0.6, 1.5, 2.9], [sx, 0.9, 1.45]);
    for (let i = 0; i < n; i++) {
      part(g, F.linen, [cw - 0.12, 0.3, 2.4], [-w / 2 + 0.6 + cw * (i + 0.5), 1.4, 1.6]);
    }
    // two scatter cushions, thrown against the arms
    for (const sx of [-w / 2 + 1.3, w / 2 - 1.3]) {
      const c = part(g, F.rug, [0.95, 0.66, 0.24], [sx, 1.68, 0.86]);
      c.rotation.x = -0.2;
    }
  }

  function dining(x, z, rot, w = 7.2, d = 3.4) {
    const g = groupAt(x, z, rot);
    part(g, F.oak, [w, 0.2, d], [0, 2.35, d / 2]);
    for (const sx of [-w / 2 + 0.7, w / 2 - 0.7]) {
      for (const sz of [0.45, d - 0.45]) part(g, F.dark, [0.28, 2.35, 0.28], [sx, 0, sz]);
    }
    const n = Math.max(2, Math.round(w / 2.5));
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + (w / n) * (i + 0.5);
      for (const side of [-1, 1]) {
        part(g, F.dark, [1.5, 1.75, 0.26], [cx, 0, d / 2 + side * 1.15]);
        part(g, F.dark, [1.5, 0.26, 1.4], [cx, 1.6, d / 2 + side * 0.62]);
      }
    }
    // a brass bowl and two candles on a runner down the middle
    part(g, F.wool, [0.9, 0.05, d - 1.2], [0, 2.55, d / 2]);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.28, 0.26, 12), F.brass);
    bowl.position.set(0, 2.7, d / 2);
    g.add(bowl);
    for (const bx of [-w / 2 + 0.9, w / 2 - 0.9]) {
      part(g, F.brass, [0.12, 0.9, 0.12], [bx, 2.55, d / 2]);
      part(g, F.shade, [0.1, 0.22, 0.1], [bx, 3.45, d / 2]);
    }
  }

  function counter(x, z, rot, len, depth = 2.1) {
    const g = groupAt(x, z, rot);
    part(g, F.dark, [len, 2.9, depth], [0, 0, depth / 2]);
    part(g, F.top, [len, 0.2, depth + 0.12], [0, 2.9, depth / 2]);
    part(g, F.dark, [len, 2.3, depth * 0.62], [0, 7.1, depth * 0.31]);
    part(g, F.top, [len * 0.4, 0.06, 0.3], [0, 7.02, depth * 0.31]);
    // the stone splashback between counter and wall cabinets
    part(g, F.top, [len, 4.0, 0.08], [0, 3.1, 0.08]);
    // brass pulls on every drawer below and every cabinet above
    for (let px = -len / 2 + 0.7; px < len / 2 - 0.4; px += 1.15) {
      part(g, F.brass, [0.5, 0.06, 0.06], [px, 1.82, depth + 0.03]);
      part(g, F.brass, [0.06, 0.5, 0.06], [px, 7.24, depth * 0.62 + 0.05]);
    }
    // the sink and its tap, and the hob with four burners
    part(g, F.dark, [len * 0.26, 0.03, depth * 0.6], [-len * 0.26, 3.1, depth * 0.5]);
    part(g, F.brass, [0.1, 0.62, 0.1], [-len * 0.26, 3.1, depth * 0.28]);
    part(g, F.brass, [0.08, 0.08, 0.5], [-len * 0.26, 3.64, depth * 0.38]);
    part(g, F.dark, [len * 0.24, 0.03, depth * 0.52], [len * 0.24, 3.1, depth * 0.5]);
    for (const [bx, bz] of [[-0.42, 0.26], [0.42, 0.26], [-0.42, -0.26], [0.42, -0.26]]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 12), F.brass);
      ring.position.set(len * 0.24 + bx, 3.14, depth * 0.5 + bz);
      g.add(ring);
    }
  }

  function island(x, z, rot, len = 6, depth = 3) {
    const g = groupAt(x, z, rot);
    part(g, F.dark, [len, 2.9, depth], [0, 0, depth / 2]);
    part(g, F.top, [len + 0.3, 0.22, depth + 0.3], [0, 2.9, depth / 2]);
    // brass pulls down the cabinet faces on both sides of the island
    for (let px = -len / 2 + 0.8; px < len / 2 - 0.5; px += 1.15) {
      if (Math.abs(px + len * 0.16) < 1.2) continue;
      part(g, F.brass, [0.5, 0.06, 0.06], [px, 1.82, depth + 0.03]);
    }
    // a prep sink set in the stone, with its small tap, and a bowl of fruit
    part(g, F.dark, [1.5, 0.03, 1.2], [-len * 0.16, 3.1, depth * 0.56]);
    part(g, F.brass, [0.09, 0.66, 0.09], [-len * 0.16, 3.1, depth * 0.34]);
    part(g, F.brass, [0.07, 0.07, 0.4], [-len * 0.16, 3.68, depth * 0.42]);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.26, 0.22, 12), F.brass);
    bowl.position.set(len * 0.22, 3.23, depth * 0.5);
    g.add(bowl);
  }

  function vanity(x, z, rot, len = 3.4) {
    const g = groupAt(x, z, rot);
    part(g, F.oak, [len, 2.5, 1.9], [0, 0, 0.95]);
    part(g, F.top, [len + 0.1, 0.18, 2.0], [0, 2.5, 0.95]);
    part(g, F.top, [len - 0.2, 1.9, 0.12], [0, 3.4, 0.06]);
    part(g, F.brass, [0.2, 0.2, 0.5], [0, 2.72, 0.5]);
  }

  function tub(x, z, rot) {
    const g = groupAt(x, z, rot);
    part(g, F.linen, [5.4, 1.8, 2.8], [0, 0, 1.4]);
    part(g, F.top, [4.9, 0.1, 2.3], [0, 1.62, 1.4]);
  }

  function rug(x, z, w, d) {
    hbox(F.rug, [w, 0.03, d], [x, 0.06, z], { cast: false });
  }

  function wardrobe(x, z, rot, w = 6.6) {
    const g = groupAt(x, z, rot);
    part(g, F.dark, [w, 7.4, 2.1], [0, 0, 1.05]);
    part(g, F.oak, [w - 0.3, 6.9, 0.12], [0, 0.2, 2.12]);
    part(g, F.brass, [0.08, 2.4, 0.14], [-0.5, 3.6, 2.2]);
    part(g, F.brass, [0.08, 2.4, 0.14], [0.5, 3.6, 2.2]);
  }

  function sideboard(x, z, rot, len = 6) {
    const g = groupAt(x, z, rot);
    part(g, F.dark, [len, 2.2, 1.7], [0, 0, 0.85]);
    part(g, F.top, [len + 0.1, 0.16, 1.8], [0, 2.2, 0.85]);
    for (let px = -len / 2 + 0.8; px < len / 2 - 0.4; px += 1.1) {
      part(g, F.brass, [0.06, 0.4, 0.06], [px, 1.2, 1.74]);
    }
  }

  function coffee(x, z, w = 4, d = 2) {
    const g = groupAt(x, z, 0);
    part(g, F.oak, [w, 0.16, d], [0, 1.15, 0]);
    for (const sx of [-w / 2 + 0.3, w / 2 - 0.3]) {
      for (const sz of [-d / 2 + 0.25, d / 2 - 0.25]) part(g, F.dark, [0.16, 1.15, 0.16], [sx, 0, sz]);
    }
    // books squared up, and a dish beside them
    part(g, F.rug, [0.95, 0.09, 0.7], [w * 0.16, 1.31, d * 0.08]);
    part(g, F.linen, [0.8, 0.08, 0.58], [w * 0.16, 1.4, d * 0.02]);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.14, 12), F.brass);
    dish.position.set(-w * 0.2, 1.38, -d * 0.05);
    g.add(dish);
  }

  function armchair(x, z, rot) {
    const g = groupAt(x, z, rot);
    part(g, F.wool, [3.0, 1.3, 2.9], [0, 0, 1.45]);
    part(g, F.wool, [3.0, 1.4, 0.5], [0, 1.3, 0.25]);
    for (const sx of [-1.2, 1.2]) part(g, F.wool, [0.55, 1.4, 2.9], [sx, 0.8, 1.45]);
    part(g, F.linen, [1.9, 0.3, 2.3], [0, 1.3, 1.5]);
    const c = part(g, F.rug, [0.95, 0.68, 0.2], [0, 1.62, 0.8]);
    c.rotation.x = -0.22;
  }

  // front-left bedroom, its bath, and the lounge behind them
  bed(5.0, 22.2, Math.PI / 2);
  wardrobe(17.4, 29.3, Math.PI);
  rug(13.4, 22.4, 6.4, 8.6);
  vanity(25.3, 26.6, -Math.PI / 2, 3.0);
  tub(22.2, 21.6, Math.PI / 2);
  sofa(5.0, 38.4, Math.PI / 2, 8);
  armchair(11.4, 30.2, 0);
  armchair(11.4, 45.4, Math.PI);
  coffee(12.6, 38.4, 3.4, 5.2);
  rug(13.6, 38.4, 8.6, 13);
  sideboard(25.4, 42.6, -Math.PI / 2, 4.6);

  // the foyer, the corridor behind it, the kitchen and the dining room
  rug(35.2, 26.2, 10, 7);
  sideboard(26.0, 25.2, Math.PI / 2, 6);
  counter(31.0, 45.5, Math.PI, 8.6);
  island(31.0, 41.6, Math.PI, 6.4, 3);
  dining(40.9, 39.2, 0, 6.6, 3.4);

  // rear block: lounge, kitchen, the two bedrooms, the corridor along the garden
  sofa(5.0, 53.4, Math.PI / 2, 9);
  armchair(19.0, 46.8, 0);
  armchair(12.0, 61.0, Math.PI);
  coffee(11.6, 53.4, 4.4, 3);
  rug(12.8, 53.6, 10, 10.6);
  sideboard(25.4, 58.0, -Math.PI / 2, 5.2);
  counter(45.1, 53.2, -Math.PI / 2, 10);
  island(35.4, 53.0, Math.PI, 6, 3);
  bed(5.0, 67.2, Math.PI / 2);
  wardrobe(18.4, 72.7, Math.PI);
  rug(14.4, 67.2, 6.4, 8.6);
  bed(45.0, 66.2, -Math.PI / 2);
  wardrobe(40.0, 60.7, 0, 6);
  rug(36.2, 66.2, 6.4, 8.6);
  rug(25, 76.2, 30, 2.6);

  // framed pictures on the walls of the rooms the lamp reaches
  art(25.78, 3.6, 37.6, -Math.PI / 2, 3.0, 2.0, 0);     // the lounge
  art(17.2, 3.4, 30.02, 0, 2.2, 1.7, 1);                // the lounge, over the armchair
  art(36.62, 3.6, 40.6, Math.PI / 2, 2.2, 2.6, 2);       // the dining room
  art(25.78, 3.5, 54.6, -Math.PI / 2, 3.4, 2.1, 1);      // the rear lounge
  art(25.78, 3.4, 67.4, -Math.PI / 2, 2.4, 1.6, 0);      // the rear bedroom
  art(17.0, 3.4, 72.78, Math.PI, 2.4, 1.6, 1);           // the rear bedroom, at its window wall
  art(20.38, 3.4, 19.2, -Math.PI / 2, 2.2, 1.6, 2);      // the front bedroom
  art(26.22, 4.6, 26.4, Math.PI / 2, 2.4, 3.0, 0);       // the entry hall

  // a warm ceiling light in each of the rooms the lamp reaches; four lights
  // carry the ground floor, the rest hang as pendants only, so the shader stays light
  roomLight(33, 26);
  roomLight(36, 40);
  roomLight(15, 38);
  roomLight(28, 58);
  roomLight(35.6, 33.8, false);
  roomLight(15, 53, false);
  roomLight(22, 76, false);

  /* ---- balconies */
  function balcony({ x0, x1, zRail, zBack, y, planters = false, mat = M.render, spill = true }) {
    hbox(mat, [x1 - x0, 0.9, zBack - zRail], [(x0 + x1) / 2, y - 0.88, (zRail + zBack) / 2]);
    hbox(M.led, [x1 - x0 - 0.8, 0.1, 0.12], [(x0 + x1) / 2, y - 0.95, zRail + 0.12], { cast: false });
    const railH = 3.1;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.2, railH), M.rail);
    glass.position.set((x0 + x1) / 2, y + railH / 2, zRail + 0.15);
    glass.rotation.y = Math.PI;
    glass.renderOrder = 2;
    house.add(glass);
    // the glass stands in a steel shoe, and the handrail caps it
    hbox(M.railSteel, [x1 - x0, 0.16, 0.26], [(x0 + x1) / 2, y, zRail + 0.15], { cast: false });
    hbox(M.railSteel, [x1 - x0, 0.13, 0.3], [(x0 + x1) / 2, y + railH, zRail + 0.15], { cast: false });
    for (let x = x0 + 1.5; x < x1; x += 5) {
      hbox(M.railSteel, [0.09, railH, 0.09], [x, y, zRail + 0.15], { cast: false });
    }
    if (planters) {
      for (const px of [x0 + 4, x1 - 4]) {
        hbox(M.stoneDark, [3.4, 1.5, 1.6], [px, y, zRail + 1.2]);
        shrubPatch([[px - 0.8, y + 1.5, zRail + 1.2, 0.8], [px + 0.9, y + 1.5, zRail + 1.0, 0.65]], M.leaf);
      }
    }
    if (spill) {
      glowSprite([(x0 + x1) / 2 - 6, y - 1.5, zRail + 0.5], 6, 0xffb066, 0.22);
      glowSprite([(x0 + x1) / 2 + 6, y - 1.5, zRail + 0.5], 6, 0xffb066, 0.22);
    }
  }

  balcony({ x0: 4, x1: 25.4, zRail: 10.4, zBack: 13.2, y: L.f1, mat: M.conc });
  balcony({ x0: 4, x1: 25.4, zRail: 10.4, zBack: 13.2, y: L.f2, planters: true, mat: M.conc });
  balcony({ x0: 26.6, x1: 45.6, zRail: 11.4, zBack: 13.2, y: L.f1, mat: M.darkStone });
  balcony({ x0: 26.6, x1: 45.6, zRail: 11.4, zBack: 13.2, y: L.f2, planters: true, mat: M.darkStone });

  /* ---- the concrete frame at the far left, as the render projects it: its
     column, its balconies at each upper floor and the canopy over the top,
     each ceiling carrying its warm downlights */
  hbox(M.conc, [0.9, L.roof + 3.35, 0.9], [1.15, 0, 10.85]);
  balcony({ x0: 0.3, x1: 4.0, zRail: 10.4, zBack: 15.8, y: L.f1, mat: M.conc, spill: false });
  balcony({ x0: 0.3, x1: 4.0, zRail: 10.4, zBack: 15.8, y: L.f2, mat: M.conc, spill: false });
  hbox(M.conc, [3.2, 0.7, 5.8], [1.8, L.roof + 2.65, 13.1]);
  for (const y of [L.f1, L.f2]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.1), M.rail);
    side.position.set(0.42, y + 1.55, 13.1);
    side.rotation.y = Math.PI / 2;
    side.renderOrder = 2;
    house.add(side);
    hbox(M.railSteel, [0.26, 0.16, 5.3], [0.42, y, 13.1], { cast: false });
    hbox(M.railSteel, [0.3, 0.13, 5.4], [0.42, y + 3.1, 13.1], { cast: false });
    for (const pz of [10.8, 13.1, 15.4]) hbox(M.railSteel, [0.09, 3.1, 0.09], [0.42, y, pz], { cast: false });
    // the teak battens let into the face of the concrete column, the golden
    // strip the render runs between the slabs
    hbox(M.darkPanel, [0.6, 9.6, 0.12], [1.15, y - 0.9, 10.38], { cast: false });
    slatScreen({ w: 0.56, h: 9.6, x: 1.15, y: y - 0.9, z: 10.3, count: 2, size: [0.2, 0.26] });
    for (const [lx, lz] of [[1.25, 11.6], [3.1, 12.6], [1.25, 14.4]]) {
      hbox(M.metal, [0.36, 0.1, 0.36], [lx, y - 0.98, lz], { cast: false });
      hbox(M.led, [0.26, 0.05, 0.26], [lx, y - 1.03, lz], { cast: false });
      glowSprite([lx, y - 1.85, lz], 2.2, 0xffc48a, 0.42);
    }
  }
  for (const [lx, lz] of [[1.25, 11.8], [3.0, 13.0], [1.3, 14.6]]) {
    hbox(M.led, [0.26, 0.05, 0.26], [lx, L.roof + 2.6, lz], { cast: false });
    glowSprite([lx, L.roof + 1.5, lz], 2.2, 0xffc48a, 0.42);
  }

  hbox(M.stone, [1.1, L.f1, 1.1], [45.4, 0, 13.6]);
  hbox(M.led, [18.6, 0.1, 0.12], [35.6, L.f1 - 0.12, 12.6], { cast: false });
  glowSprite([33, L.f1 - 1.6, 14], 12, 0xffc48a, 0.42);
  glowSprite([33, 5.5, 17.4], 11, 0xffb877, 0.4);
  glowSprite([40, 4.0, 16.5], 9, 0xffb877, 0.26);
  glowSprite([20, 3.4, 16.2], 9, 0xffb877, 0.22);
  glowSprite([33, 4.2, 16.5], 9, 0xffb877, 0.34);
  glowSprite([38.5, 3.0, 18.6], 8, 0xffb877, 0.26);
  glowSprite([12, 2.6, 17.5], 9, 0xffb877, 0.24);

  /* ---- roof: parapet, bulkhead, tank */
  const rz0 = 12.2, rz1 = C.z1 + 0.6, rx0 = A.x0 - 0.6, rx1 = B.x1 + 0.6;
  const PH2 = 1.7;             // the right mass parapet, lower than the tower frame
  // the parapet over the right mass and the rear, at the height the render holds it
  hbox(M.render, [20.9, PH2, 0.6], [36.1, L.roof, rz0 + 0.3]);
  hbox(M.render, [0.6, PH2, rz1 - rz0], [rx0 + 0.3, L.roof, (rz0 + rz1) / 2]);
  hbox(M.render, [0.6, PH2, rz1 - rz0], [rx1 - 0.3, L.roof, (rz0 + rz1) / 2]);
  hbox(M.render, [rx1 - rx0, PH2, 0.6], [(rx0 + rx1) / 2, L.roof, rz1 - 0.3]);
  // the low parapet behind the tower's frame, a step above the roof slab
  hbox(M.render, [21.7, 1.5, 0.6], [15.0, L.roof, rz0 + 0.3]);
  hbox(M.render, [20.9, 0.24, 0.8], [36.1, L.roof + PH2, rz0 + 0.3], { cast: false });
  hbox(M.render, [0.8, 0.24, rz1 - rz0 + 0.2], [rx0 + 0.3, L.roof + PH2, (rz0 + rz1) / 2], { cast: false });
  hbox(M.render, [0.8, 0.24, rz1 - rz0 + 0.2], [rx1 - 0.3, L.roof + PH2, (rz0 + rz1) / 2], { cast: false });
  hbox(M.render, [rx1 - rx0 + 0.2, 0.24, 0.8], [(rx0 + rx1) / 2, L.roof + PH2, rz1 - 0.3], { cast: false });
  hbox(M.render, [21.9, 0.24, 0.8], [15.0, L.roof + 1.5, rz0 + 0.3], { cast: false });
  /* the coping stands on a shadow gap, as a real one does, and the roof water
     comes down four pipes on the outer faces of the side and rear walls */
  hbox(gapMat, [20.9, 0.13, 0.1], [36.1, L.roof + PH2 - 0.16, rz0 - 0.03], { cast: false });
  hbox(gapMat, [rx1 - rx0, 0.13, 0.1], [(rx0 + rx1) / 2, L.roof + PH2 - 0.16, rz1 + 0.03], { cast: false });
  for (const [px, pz] of [[3.88, 16.8], [46.12, 44.6], [3.88, 78.2], [41.5, 80.12]]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, L.roof - 1.2, 8), M.metal);
    pipe.position.set(px, (L.roof - 1.2) / 2, pz);
    pipe.castShadow = false;
    house.add(pipe);
    // the hopper that takes the roof water into the pipe
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.19, 0.5, 8), M.metal);
    hopper.position.set(px, L.roof - 0.95, pz);
    house.add(hopper);
    // a band at every storey holds the pipe to the wall
    for (const by of [3.0, L.f1 + 3.0, L.f2 + 3.0]) {
      hbox(M.metal, [0.46, 0.12, 0.46], [px, by, pz], { cast: false });
    }
    hbox(M.metal, [0.34, 0.28, 0.34], [px, L.roof - 1.2, pz], { cast: false });   // the collar under the hopper
    hbox(M.metal, [0.3, 0.5, 0.4], [px, 0.12, pz], { cast: false });               // the shoe at its foot
  }
  // the bulkhead and the tank are kept below the parapet, as the render hides
  // them behind it, so the roof reads as one clean line from the street
  hbox(M.render, [6, 1.5, 6], [33, L.roof, 52]);
  hbox(M.render, [6.4, 0.24, 6.4], [33, L.roof + 1.5, 52], { cast: false });
  hbox(M.brass, [0.14, 0.8, 0.12], [34.3, L.roof + 0.9, 48.88], { cast: false });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 2.2, 14), M.railSteel);
  tank.position.set(12, L.roof + 1.1, 52);
  tank.castShadow = true;
  house.add(tank);

  /* the roof as it is used: a paved walk round the plant, the condensers, the
     stair skylight and the vent stacks, all of it seen in the opening view */
  plane(M.gravel, [38, 50], [25, L.roof + 0.06, 47]);
  for (const [cx, cz] of [[15.5, 58], [21.5, 58]]) {
    hbox(M.railSteel, [2.2, 1.8, 2.2], [cx, L.roof, cz], { cast: false });
    for (let i = 0; i < 5; i++) {
      hbox(M.stoneDark, [2.24, 0.12, 0.1], [cx, L.roof + 0.3 + i * 0.3, cz - 1.05], { cast: false });
    }
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 16), M.stoneDark);
    fan.rotation.x = Math.PI / 2;
    fan.position.set(cx, L.roof + 1.0, cz + 1.14);
    house.add(fan);
  }
  hbox(M.render, [3.4, 0.7, 3.4], [33, L.roof, 44.5], { cast: false });
  hbox(M.glass, [2.9, 0.24, 2.9], [33, L.roof + 0.7, 44.5], { cast: false });
  for (const [vx, vz, vh] of [[9.0, 40.0, 1.5], [40.0, 62.0, 1.2], [27.5, 75.0, 1.0]]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, vh, 10), M.railSteel);
    stack.position.set(vx, L.roof + vh / 2, vz);
    stack.castShadow = true;
    house.add(stack);
  }

  /* ----------------------------------------------------------- sky and sun */
  const skyTex = canvasTex(512, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0.0, '#4a7fbc');
    g.addColorStop(0.28, '#7ba2d0');
    g.addColorStop(0.42, '#a8bfda');
    g.addColorStop(0.48, '#c6cfd7');
    g.addColorStop(0.5, '#e8d2b4');
    g.addColorStop(0.55, '#dcc4a0');
    g.addColorStop(1.0, '#8a7e70');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // high cloud catching the last of the light, soft streaks above the horizon
    for (let i = 0; i < 18; i++) {
      const cx = rnd() * s, cy = s * (0.1 + rnd() * 0.32);
      const rx = s * (0.14 + rnd() * 0.24), ry = s * (0.012 + rnd() * 0.022);
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      cg.addColorStop(0, `rgba(255,240,222,${0.1 + rnd() * 0.12})`);
      cg.addColorStop(1, 'rgba(255,240,222,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, 6.3);
      ctx.fill();
      ctx.restore();
    }
  });
  // haze toward the horizon, so the ground meets the sky without a hard edge
  scene.fog = new THREE.FogExp2(0xcdc3b6, 0.0004);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(680, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, toneMapped: false, depthWrite: false, fog: false }),
  );
  sky.rotation.y = Math.PI / 3;
  scene.add(sky);

  const envSrc = canvasTex(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#7a9cc6');
    g.addColorStop(0.4, '#c8c3bb');
    g.addColorStop(0.5, '#e6c09a');
    g.addColorStop(0.62, '#7a7168');
    g.addColorStop(1, '#4c463f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  envSrc.mapping = THREE.EquirectangularReflectionMapping;
  if (renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(envSrc).texture;
    pmrem.dispose();
  }

  scene.add(new THREE.HemisphereLight(0xa8bcd8, 0x4a463f, 0.46));

  // the approved render is taken at dusk: a soft warm sun low in the west,
  // a cool fill from the sky, and the warm light of the house itself leading
  const sun = new THREE.DirectionalLight(0xffd2a6, 1.12);
  sun.position.set(34, 44, -72);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 340;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  sun.target.position.set(25, 8, 40);
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(0x9ab4d4, 0.3);
  fill.position.set(-60, 34, 40);
  scene.add(fill);

  // soft light off the street, so the elevation never falls into a black shadow
  const bounce = new THREE.DirectionalLight(0xffe2c4, 0.24);
  bounce.position.set(30, 12, -60);
  scene.add(bounce);

  /* -------------------------------------------------------------- walking */
  function groundY(x, z) {
    const inGate = x > 6.0 && x < 18.3 && z > -3.2 && z < 1.4;
    if (inGate) {
      const t = Math.min(1, Math.max(0, (z + 3.2) / 4.0));
      return STREET_Y + t * 1.3;
    }
    if (x > 2.2 && x < 5.5 && z > -4.2 && z < 0.2) {
      const t = Math.min(1, Math.max(0, (z + 4.2) / 4.0));
      return STREET_Y + (Math.floor(t * 4) / 4) * 1.3;
    }
    if (z < 0.4) return STREET_Y;
    if (x < 0.4 || x > 49.6 || z > 89.6) return STREET_Y;
    return 0;
  }

  const views = {
    front: { pos: [25, 6.5, -190], target: [25, 18.4, 20], fov: 14 },
    air: { pos: [96, 46, -60], target: [25, 13, 36] },
    airPortrait: { pos: [88, 60, -124], target: [25, 18, 36] },
    street: { pos: [25, 8, -58], target: [25, 16, 16] },
    entry: { pos: [31, 6.5, -20], target: [33, 11, 14] },
    rise: { pos: [68, 34, -24], target: [24, 17, 34] },
    rear: { pos: [-32, 26, 112], target: [24, 14, 54] },
  };

  /* every lit window in the house, drawn in one instanced batch per canvas */
  function bakeLit() {
    const geo = new THREE.PlaneGeometry(1, 1);
    scene.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    for (let k = 0; k < roomTexs.length; k++) {
      const items = lit.filter((l) => l.k === k);
      if (!items.length) continue;
      const mat = new THREE.MeshBasicMaterial({
        map: roomTexs[k], transparent: true, depthWrite: false, toneMapped: false,
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((l, i) => {
        // every facade is built with its +z turned into the house, so the room
        // plate is turned about and set out past the glass toward the street
        m.makeRotationY(Math.PI);
        m.scale(one.set(l.w, l.h, 1));
        m.setPosition(l.x, l.y, -l.z);
        m.premultiply(l.g.matrixWorld);
        inst.setMatrixAt(i, m);
      });
      inst.renderOrder = 1;          // over the glass, under the balustrades
      inst.frustumCulled = false;
      inst.name = 'lit-' + k;
      scene.add(inst);
    }
  }
  bakeLit();

  /* ------------------------------------------------ the house, batched
     Every pier, mullion and table leg above is a small solid of its own, which
     is how the model is easiest to read and the slowest thing to draw. With the
     scene complete, the static solids are folded into one mesh per material
     (js/optimize.js): the same house, in a few dozen draw calls. Doors, glass,
     door leaves keep a batch of their own, so they still swing. */
  const stats = window.BH && window.BH.optimize ? window.BH.optimize(scene) : null;

  /* ----------------------------------------------------------------- mirror
     The approved render looks at the house from the street with the left tower
     on the viewer's left. The plan is laid with the left mass at the larger x,
     which reads from the street on the right, so the whole model is mirrored
     in x once it is built: the same plan, seen the right way round. Walking,
     the colliders, the doors and the views are mirrored with it. */
  const root = new THREE.Group();
  root.scale.x = -1;
  root.position.x = PLOT.w;
  for (const child of scene.children.slice()) {
    if (child === sky || child === sun || child === sun.target || child === fill || child === bounce || child.isLight) continue;
    root.add(child);
  }
  scene.add(root);

  for (const c of colliders) {
    const x0 = PLOT.w - c.x1;
    c.x1 = PLOT.w - c.x0;
    c.x0 = x0;
  }
  for (const d of doors) d.x = PLOT.w - d.x;

  const viewsM = {};
  for (const [k, v] of Object.entries(views)) {
    viewsM[k] = {
      pos: [PLOT.w - v.pos[0], v.pos[1], v.pos[2]],
      target: [PLOT.w - v.target[0], v.target[1], v.target[2]],
    };
    if (v.fov) viewsM[k].fov = v.fov;
  }
  const groundYM = (x, z) => groundY(PLOT.w - x, z);

  return {
    scene, colliders, doors, views: viewsM, groundY: groundYM, eye: EYE, house, sun, stats,
    // just inside the gate, on the line the drive takes to the porch
    walkStart: { pos: [PLOT.w - 12.3, 0, 2.0], yaw: -(Math.PI + 1.05), pitch: 0.03 },
    dispose() {
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        }
      });
    },
  };
}

/* what the page reads from this file */
window.BH = Object.assign(window.BH || {}, { L, createWorld });

})();
