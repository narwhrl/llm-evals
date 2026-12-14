import * as THREE from 'three';
import {
  PAL, toon, basic, box, cyl, sph, torus, outline, snowMound, snowSlab,
  canvasTex, addIcicleRow, onUpdate, rand, rr, makeGlow, makeRope
} from './util.js';

export const SIZE = 26;
export const HALF = 13;
export const WATER_Y = -0.62;
export const QUAY_X = -3;
export const QUAY_Z = -7;
export const BASE_BOTTOM = -3.35;
export const SEABED_Y = -3.02;

export const env = {
  lighthouseBeam: null,
  waveSamples: [],
};

function concreteBlocksTexture() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#727c87';
    ctx.fillRect(0, 0, w, h);
    const rows = 5;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 42;
      for (let x = -off; x < w; x += 84) {
        const c = 96 + Math.floor(rand() * 38) - 18;
        ctx.fillStyle = `rgb(${c},${c + 5},${c + 12})`;
        ctx.fillRect(x + 2, r * rh + 2, 80, rh - 4);
        // speckle
        ctx.fillStyle = 'rgba(40,48,58,0.12)';
        for (let k = 0; k < 8; k++) ctx.fillRect(x + 4 + rand() * 70, r * rh + 4 + rand() * (rh - 10), 2 + rand() * 5, 1 + rand() * 2);
      }
    }
    // mortar lines
    ctx.strokeStyle = 'rgba(38,45,55,0.65)';
    ctx.lineWidth = 2;
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(w, r * rh); ctx.stroke(); }
    // tide marks (dark wet bands)
    const tide = [0.52, 0.68, 0.84];
    tide.forEach((t, i) => {
      const y = t * h;
      ctx.fillStyle = `rgba(26,42,48,${0.28 + i * 0.1})`;
      ctx.fillRect(0, y, w, 6 + i * 3);
      ctx.fillStyle = `rgba(172,196,200,${0.22 - i * 0.04})`;
      ctx.fillRect(0, y - 5, w, 3);
    });
    // algae & stains
    for (let i = 0; i < 45; i++) {
      const x = rand() * w;
      const y = h * (0.5 + rand() * 0.5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, 8 + rand() * 20);
      g.addColorStop(0, `rgba(34,62,48,${0.18 + rand() * 0.2})`);
      g.addColorStop(1, 'rgba(34,62,48,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 30, y - 30, 60, 60);
    }
    // ice/wet sheen at bottom
    const grad = ctx.createLinearGradient(0, h * 0.6, 0, h);
    grad.addColorStop(0, 'rgba(22,48,60,0)');
    grad.addColorStop(1, 'rgba(18,42,54,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);
  });
}

function snowTopTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e8f1fa';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      const x = rand() * w, y = rand() * h;
      const r = 20 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const bright = rand() > 0.5;
      g.addColorStop(0, bright ? 'rgba(255,255,255,0.55)' : 'rgba(172,196,220,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // wind ripples
    ctx.strokeStyle = 'rgba(180,202,224,0.35)';
    for (let i = 0; i < 40; i++) {
      const x = rand() * w, y = rand() * h;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 40, y - 6, x + 80, y + 8, x + 130, y);
      ctx.stroke();
    }
  });
}

function makeLadder(parent, x, y, z, rotY = 0, height = 2.6) {
  const g = new THREE.Group();
  const m = toon(0x6b4a36);
  const mRust = toon(0x8a4f33);
  // two rails
  for (const sx of [-0.3, 0.3]) {
    const rail = box(0.07, height, 0.07, mRust, { pos: [sx, 0, 0] });
    g.add(rail);
  }
  const rungs = 7;
  for (let i = 0; i < rungs; i++) {
    const y0 = -height / 2 + 0.2 + i * (height - 0.35) / (rungs - 1);
    g.add(box(0.68, 0.055, 0.055, m, { pos: [0, y0, 0] }));
    // snow on rung
    if (i % 2 === 0) g.add(box(0.6, 0.05, 0.1, toon(PAL.snow), { pos: [0, y0 + 0.05, 0.02], cast: false }));
  }
  // ice shell on lower rungs
  for (let i = 0; i < 3; i++) {
    const y0 = -height / 2 + 0.25 + i * 0.42;
    g.add(cyl(0.085, 0.085, 0.62, new THREE.MeshToonMaterial({ color: 0xbfe8f6, transparent: true, opacity: 0.55 }), 6, { pos: [0, y0, 0], rot: [0, 0, Math.PI / 2] }));
  }
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);
  // icicles under bottom rung
  addIcicleRow(g, -0.28, -height / 2 + 0.08, 0, 0.28, 0, 4, { len: 0.35 });
  return g;
}

function buildBaseAndQuay(scene) {
  const concreteTex = concreteBlocksTexture();
  const concreteMat = new THREE.MeshToonMaterial({ map: concreteTex, color: 0xffffff });
  const concretePlain = toon(PAL.concrete);
  const concreteDark = toon(PAL.concreteDark);

  // Land mass L-shape (left arm + back arm)
  const leftMass = box(10, 3.35, 26, concreteMat, { pos: [-8, -1.675, 0] });
  const backMass = box(16, 3.35, 6, concreteMat, { pos: [5, -1.675, -10] });
  scene.add(leftMass, backMass);

  // dark plinth trim along bottom
  scene.add(box(10.12, 0.16, 26.12, concreteDark, { pos: [-8, -3.3, 0], cast: false }));
  scene.add(box(16.12, 0.16, 6.12, concreteDark, { pos: [5, -3.3, -10], cast: false }));

  // Concrete deck top
  const deckMat = new THREE.MeshToonMaterial({ map: canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7d8792'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '220,228,236' : '40,48,58'},${0.03 + rand() * 0.09})`;
      const s = 1 + rand() * 5;
      ctx.fillRect(rand() * w, rand() * h, s, s);
    }
    ctx.strokeStyle = 'rgba(50,58,68,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(0, i * h / 4); ctx.lineTo(w, i * h / 4); ctx.stroke(); }
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * w / 4, 0); ctx.lineTo(i * w / 4, h); ctx.stroke(); }
  }, { repeat: [3, 3] }) });
  const deckLeft = box(10, 0.12, 26, deckMat, { pos: [-8, 0.03, 0], cast: false });
  const deckBack = box(16, 0.12, 6, deckMat, { pos: [5, 0.03, -10], cast: false });
  scene.add(deckLeft, deckBack);

  // Snow blanket (L-shaped extruded shape, slightly irregular)
  const snowTex = snowTopTexture();
  const snowMat = new THREE.MeshToonMaterial({ map: snowTex, color: 0xf6fbff });
  const shape = new THREE.Shape();
  const pts = [
    [-12.92, 12.92], [-12.92, -12.92], [12.92, -12.92], [12.92, -7.08],
    [-3.1, -7.08], [-3.34, -5.8], [-3.28, -2.5], [-3.36, 1.2], [-3.24, 3.0],
    [-3.3, 4.9], [-3.2, 8.0], [-3.28, 12.92],
  ];
  pts.forEach(([x, z], i) => { if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z); });
  const snowGeo = new THREE.ShapeGeometry(shape);
  snowGeo.rotateX(-Math.PI / 2);
  const snowBlanket = new THREE.Mesh(snowGeo, snowMat);
  snowBlanket.position.y = 0.115;
  snowBlanket.receiveShadow = true;
  scene.add(snowBlanket);

  // exposed worn concrete patches on snow
  const patchMat = toon(0x87919b);
  const patches = [
    [-1.0, 1.2, 1.7, 0.9], [-5.2, 3.2, 2.2, 1.1], [-7.4, 10.4, 1.8, 1.4],
    [2.5, -5.2, 2.4, 1.2], [7.5, -4.0, 1.8, 0.9], [-2.2, -3.0, 1.4, 0.8],
    [-10.2, 1.0, 1.6, 1.0], [-9.4, 9.4, 1.4, 1.2], [4.8, -9.6, 2.0, 1.2],
  ];
  patches.forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 9), patchMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.set(w, d, 1);
    p.position.set(x, 0.13 + rand() * 0.01, z);
    p.rotation.z = rand() * 3;
    p.receiveShadow = true;
    scene.add(p);
  });

  // Snow ridges (wind sculpted drifts)
  const ridgeMat = toon(PAL.snow);
  for (let i = 0; i < 42; i++) {
    let x, z;
    if (rand() < 0.62) { x = rr(-12.2, -3.8); z = rr(-12, 12); }
    else { x = rr(-3.5, 12.2); z = rr(-12.4, -7.4); }
    const ang = -0.5 + rr(-0.25, 0.25);
    const len = rr(0.7, 2.4);
    const m = snowMound(len, rr(0.13, 0.34), rr(0.32, 0.7), PAL.snow, true);
    m.rotation.y = ang;
    m.position.set(x, 0.12, z);
    scene.add(m);
  }
  // drifts against walls & corners
  const drifts = [
    [-12.15, 3.6, 1.1, 0.8, 5.0], [-12.15, -5.2, 1.2, 0.85, 3.4],
    [-1.0, -12.15, 4.5, 0.9, 1.2], [7.8, -12.15, 4.0, 0.85, 1.15],
    [-10.6, -6.0, 2.4, 0.8, 1.3], [-3.9, 12.15, 1.3, 0.7, 1.1],
  ];
  drifts.forEach(([x, z, w, h, d]) => {
    const m = snowMound(w, h, d, PAL.snow, true);
    m.position.set(x, 0.08 + h * 0.22, z);
    scene.add(m);
  });

  // ---- Guard curb with yellow/black diagonal stripes ----
  const stripeTex = canvasTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e8c22e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#23272d';
    for (let x = -h; x < w + h; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, h); ctx.lineTo(x + 22, h); ctx.lineTo(x + 22 + h, 0); ctx.lineTo(x + h, 0);
      ctx.closePath(); ctx.fill();
    }
    // wear
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '110,116,124' : '235,242,248'},${rand() * 0.35})`;
      const ww = 2 + rand() * 12;
      ctx.fillRect(rand() * w, rand() * h, ww, 1 + rand() * 4);
    }
  }, { repeat: [4, 1] });
  const curbMat = new THREE.MeshToonMaterial({ map: stripeTex });
  const curbH = 0.32;
  const curbs = [
    // left edge segments (gap for stairs z 2.9..5.0)
    [-3.28, -2.05, 0.42, 0.34, 9.9],  // z from -7 to 2.9
    [-3.28, 8.95, 0.42, 0.34, 7.9],   // z from 5.0 to 12.9
    // back edge
    [2.3, -7.28, 10.5, 0.34, 0.42],
  ];
  curbs.forEach(([x, z, w, h, d], idx) => {
    const c = box(w, curbH, d, curbMat, { pos: [x, curbH / 2 + 0.04, z] });
    outline(c, 40);
    scene.add(c);
    // snow cap on parts (kept inside segment bounds)
    const cap = snowMound(w * 0.92, 0.16, d * 0.98, PAL.snow, true);
    cap.position.set(x + rr(-0.04, 0.04), curbH + 0.1, z + rr(-0.1, 0.1));
    scene.add(cap);
    if (idx < 2) {
      const cap2 = snowMound(w * 0.9, 0.14, d * 0.34, PAL.snow, true);
      cap2.position.set(x, curbH + 0.09, z + (idx === 0 ? -d * 0.28 : d * 0.24));
      scene.add(cap2);
    }
  });

  // ---- Exposed quay wall cutaways (front +z and right +x land faces) ----
  // concrete block texture already covers faces; add tide lines + wet band + ice + ladder/rings on cutaway faces
  const wetMat = new THREE.MeshBasicMaterial({ color: 0x1c303a, transparent: true, opacity: 0.36, depthWrite: false });
  // +z land cutaway x -13..-3
  const zFaceWet = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.25), wetMat);
  zFaceWet.position.set(-8, -0.9, HALF + 0.012);
  scene.add(zFaceWet);
  addIcicleRow(scene, -12.7, -0.62, HALF + 0.06, -3.3, HALF + 0.06, 14, { len: 0.5, thick: 0.065 });
  // frozen seaweed strands hanging from quay bottom edge
  const weedMat = toon(0x2a4736, { side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) {
    const x = -12.4 + i * 0.8 + rr(-0.2, 0.2);
    const len = rr(0.35, 0.8);
    const strand = new THREE.Mesh(new THREE.PlaneGeometry(0.14, len), weedMat);
    strand.position.set(x, -2.95 + len / 2 - 0.25, HALF + 0.07);
    strand.rotation.z = rr(-0.3, 0.3);
    strand.rotation.y = rr(-0.4, 0.4);
    scene.add(strand);
  }
  makeLadder(scene, -9.6, -1.35, HALF + 0.08, 0, 2.7);
  // mooring rings on cutaway
  for (const x of [-11.4, -7.0, -4.6]) {
    const ring = torus(0.2, 0.045, toon(PAL.rust), { pos: [x, -0.15, HALF + 0.07], rot: [0.15, 0, 0] });
    scene.add(ring);
    const snowRing = torus(0.2, 0.05, toon(PAL.snow), { pos: [x, -0.02, HALF + 0.1], rot: [0.1, 0, 0] });
    snowRing.scale.set(1, 0.45, 1);
    scene.add(snowRing);
  }
  // +x land cutaway z -13..-7
  const xFaceWet = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.25), wetMat);
  xFaceWet.rotation.y = Math.PI / 2;
  xFaceWet.position.set(HALF + 0.012, -0.9, -10);
  scene.add(xFaceWet);
  addIcicleRow(scene, HALF + 0.06, -0.62, -12.7, HALF + 0.06, -7.3, 9, { len: 0.48, thick: 0.06 });

  // ---- Inner quay walls facing water ----
  const wallTex = concreteBlocksTexture();
  const wallMat = new THREE.MeshToonMaterial({ map: wallTex, color: 0xe8edf2 });
  // along x=-3 from z=-7..13 (face +x)
  const wallA = box(0.22, 3.1, 20, wallMat, { pos: [QUAY_X - 0.02, -1.5, 3], cast: false });
  scene.add(wallA);
  // along z=-7 from x=-3..13 (face +z)
  const wallB = box(16, 3.1, 0.22, wallMat, { pos: [5, -1.5, QUAY_Z - 0.02], cast: false });
  scene.add(wallB);

  // tide line strips on inner walls
  const tideMat = new THREE.MeshBasicMaterial({ color: 0x152a33, transparent: true, opacity: 0.5, depthWrite: false });
  for (const y of [-1.35, -2.0, -2.6]) {
    scene.add(box(0.03, 0.07 + rand() * 0.04, 19.9, tideMat, { pos: [QUAY_X + 0.1, y, 3], cast: false, receive: false }));
    scene.add(box(15.9, 0.07 + rand() * 0.04, 0.03, tideMat, { pos: [5, y, QUAY_Z + 0.1], cast: false, receive: false }));
  }
  // algae / dark wet base along walls
  const algaeMat = new THREE.MeshBasicMaterial({ color: 0x1f3b30, transparent: true, opacity: 0.45, depthWrite: false });
  scene.add(box(0.03, 0.7, 20, algaeMat, { pos: [QUAY_X + 0.105, WATER_Y - 0.1, 3], cast: false }));
  scene.add(box(16, 0.7, 0.03, algaeMat, { pos: [5, WATER_Y - 0.1, QUAY_Z + 0.105], cast: false }));

  // ice crust & snow overhang at waterline on inner walls
  const iceMat = new THREE.MeshToonMaterial({ color: 0x9bd8ec, transparent: true, opacity: 0.72, roughness: 0.1 });
  for (let i = 0; i < 26; i++) {
    const z = -6.7 + i * 0.76;
    const shard = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(0.12, 0.3), 0), iceMat);
    shard.position.set(QUAY_X + 0.16 + rr(-0.04, 0.08), WATER_Y + rr(0.02, 0.16), z);
    shard.scale.set(0.7, 0.55, 1.4 + rand());
    shard.rotation.y = rand() * 3;
    scene.add(shard);
  }
  for (let i = 0; i < 16; i++) {
    const x = -2.8 + i * 1.02;
    const shard = new THREE.Mesh(new THREE.IcosahedronGeometry(rr(0.12, 0.3), 0), iceMat);
    shard.position.set(x, WATER_Y + rr(0.02, 0.16), QUAY_Z + 0.16 + rr(-0.04, 0.08));
    shard.scale.set(1.4 + rand(), 0.55, 0.7);
    shard.rotation.y = rand() * 3;
    scene.add(shard);
  }
  // snow lip overhang on top of inner walls
  for (let i = 0; i < 30; i++) {
    const z = -6.8 + i * 0.68;
    const m = snowMound(0.42, 0.16, 0.55, PAL.snow, true);
    m.position.set(QUAY_X + 0.04, 0.17, z);
    scene.add(m);
  }
  for (let i = 0; i < 17; i++) {
    const x = -2.8 + i * 0.98;
    const m = snowMound(0.6, 0.16, 0.42, PAL.snow, true);
    m.position.set(x, 0.17, QUAY_Z + 0.04);
    scene.add(m);
  }
  // hanging ice curtain & seaweed on inner wall
  addIcicleRow(scene, QUAY_X + 0.16, WATER_Y + 0.25, -4.5, QUAY_X + 0.16, 12.6, 16, { len: 0.42, thick: 0.055 });
  addIcicleRow(scene, 1.5, WATER_Y + 0.25, QUAY_Z + 0.16, 12.6, QUAY_Z + 0.16, 12, { len: 0.4, thick: 0.055 });
  const weedStrands = [];
  for (let i = 0; i < 14; i++) {
    const alongX = rand() < 0.5;
    const len = rr(0.5, 1.15);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, len, 1, 4), weedMat);
    const g = new THREE.Group();
    mesh.position.y = -len / 2;
    g.add(mesh);
    if (alongX) g.position.set(rr(0.5, 12), -0.5, QUAY_Z + 0.2);
    else g.position.set(QUAY_X + 0.2, -0.5, rr(-5, 12));
    g.rotation.y = rr(-0.6, 0.6);
    scene.add(g);
    weedStrands.push({ g, ph: rand() * 6, amp: rr(0.06, 0.16) });
  }
  onUpdate((t) => {
    for (const w of weedStrands) {
      w.g.rotation.x = Math.sin(t * 1.6 + w.ph) * w.amp + 0.12;
      w.g.rotation.z = Math.sin(t * 1.1 + w.ph) * w.amp * 0.5;
    }
  });
  // inner ladders by stairs and back wall
  makeLadder(scene, -2.82, -1.35, 8.8, Math.PI / 2, 2.5);
  makeLadder(scene, 6.1, -1.35, -6.82, 0, 2.5);

  // vertical corner cut edge where water meets land (+x face z=-7 boundary)
  scene.add(box(0.1, 2.7, 0.1, toon(PAL.concreteDark), { pos: [HALF + 0.02, -1.85, QUAY_Z], cast: false }));
}

function buildWaterAndUnderwater(scene) {
  // Water volume (transparent tinted box)
  const wW = HALF - QUAY_X; // 16
  const wD = HALF - QUAY_Z; // 20
  const cx = (QUAY_X + HALF) / 2;
  const cz = (QUAY_Z + HALF) / 2;
  const wH = WATER_Y - SEABED_Y;
  const waterBodyMat = new THREE.MeshBasicMaterial({
    color: 0x1c4856, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide,
  });
  const waterBody = new THREE.Mesh(new THREE.BoxGeometry(wW, wH, wD), waterBodyMat);
  waterBody.position.set(cx, SEABED_Y + wH / 2, cz);
  waterBody.renderOrder = 2;
  scene.add(waterBody);

  // cutaway glass faces on +z and +x with gradient
  const gradTex = canvasTex(256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(72,148,160,0.55)');
    g.addColorStop(0.25, 'rgba(42,104,120,0.42)');
    g.addColorStop(0.75, 'rgba(20,66,82,0.4)');
    g.addColorStop(1, 'rgba(10,38,52,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // caustic light streaks
    ctx.strokeStyle = 'rgba(180,230,235,0.09)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 2 + rand() * 6;
      const x = rand() * w;
      ctx.beginPath(); ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 30, h * 0.4, x - 25, h * 0.7, x + 12, h);
      ctx.stroke();
    }
  });
  const glassMat = new THREE.MeshBasicMaterial({ map: gradTex, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
  const faceZ = new THREE.Mesh(new THREE.PlaneGeometry(wW, wH), glassMat);
  faceZ.position.set(cx, SEABED_Y + wH / 2, HALF + 0.04);
  faceZ.renderOrder = 5;
  scene.add(faceZ);
  const faceX = new THREE.Mesh(new THREE.PlaneGeometry(wD, wH), glassMat);
  faceX.rotation.y = Math.PI / 2;
  faceX.position.set(HALF + 0.04, SEABED_Y + wH / 2, cz);
  faceX.renderOrder = 5;
  scene.add(faceX);
  // water surface edge rim lines
  const rimMat = new THREE.MeshBasicMaterial({ color: 0xbfe7f0, transparent: true, opacity: 0.7, depthWrite: false });
  scene.add(box(wW + 0.06, 0.035, 0.05, rimMat, { pos: [cx, WATER_Y + 0.02, HALF + 0.05], cast: false }));
  scene.add(box(0.05, 0.035, wD + 0.06, rimMat, { pos: [HALF + 0.05, WATER_Y + 0.02, cz], cast: false }));

  // ---- seabed ----
  const seabedTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#30565c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const g = 50 + rand() * 60;
      ctx.fillStyle = `rgba(${g},${g + 28},${g + 34},${0.1 + rand() * 0.3})`;
      const s = 1 + rand() * 14;
      ctx.beginPath(); ctx.ellipse(rand() * w, rand() * h, s, s * 0.6, rand() * 3, 0, 6.3); ctx.fill();
    }
  });
  const seabed = new THREE.Mesh(new THREE.PlaneGeometry(wW, wD), new THREE.MeshToonMaterial({ map: seabedTex }));
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.set(cx, SEABED_Y + 0.015, cz);
  seabed.receiveShadow = true;
  scene.add(seabed);

  const rockMat = toon(0x6a8087);
  const rockDark = toon(0x47616a);
  for (let i = 0; i < 46; i++) {
    const x = rr(QUAY_X + 0.5, HALF - 0.4);
    const z = rr(QUAY_Z + 0.5, HALF - 0.4);
    const r = rr(0.1, 0.42);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rand() < 0.5 ? rockMat : rockDark);
    rock.position.set(x, SEABED_Y + r * 0.45, z);
    rock.scale.y = rr(0.45, 0.8);
    rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rock.castShadow = false;
    scene.add(rock);
  }

  const uwLight = new THREE.PointLight(0xa8e4ee, 10, 12, 1.6);
  uwLight.position.set(8.5, -1.5, 7.5);
  scene.add(uwLight);
  // ---- old tire & anchor chain ----
  const tireMat = toon(0x1b1e22);
  const tire = torus(0.55, 0.22, tireMat, { pos: [9.2, SEABED_Y + 0.25, 10.4], rot: [Math.PI / 2 + 0.15, 0.3, 0.2] });
  scene.add(tire);
  const tire2 = torus(0.48, 0.2, tireMat, { pos: [6.4, SEABED_Y + 0.22, 11.9], rot: [Math.PI / 2 - 0.1, 0.9, 0.1] });
  scene.add(tire2);

  // anchor
  const anchor = new THREE.Group();
  const anchorMat = toon(0x3c464e);
  anchor.add(cyl(0.06, 0.06, 1.2, anchorMat, 8, { pos: [0, 0.15, 0] }));
  anchor.add(box(0.9, 0.1, 0.1, anchorMat, { pos: [0, 0.5, 0] }));
  const fluke = torus(0.5, 0.075, anchorMat, { arc: Math.PI, pos: [0, -0.1, 0], rot: [0, 0, Math.PI] });
  anchor.add(fluke);
  anchor.position.set(11.7, SEABED_Y + 0.25, 5.2);
  anchor.rotation.set(0.15, 0.5, 0.9);
  scene.add(anchor);

  // chain links along curve
  const chainMat = toon(0x4c555c);
  const chainPts = [];
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const link = torus(0.11, 0.032, chainMat, {
      pos: [11.2 - t * 3.0 + Math.sin(t * 5) * 0.35, SEABED_Y + 0.12 + Math.sin(t * 8) * 0.06, 5.6 + t * 3.4],
      rot: [Math.PI / 2 * (i % 2), t * 2, i * 0.6],
    });
    link.scale.set(1.5, 1, 1);
    scene.add(link);
  }

  // ---- frozen seaweed (bent by current) ----
  const seaWeedMat = new THREE.MeshToonMaterial({ color: 0x2b5b46, side: THREE.DoubleSide, gradientMap: undefined });
  const seaweeds = [];
  const clusters = [[11.4, 8.8], [10.2, 12.2], [7.6, 12.4], [12.1, 3.8], [4.4, 11.6], [12.3, 11.4]];
  clusters.forEach(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, SEABED_Y + 0.05, z);
    for (let i = 0; i < 5; i++) {
      const len = rr(0.8, 1.7);
      const geo = new THREE.PlaneGeometry(0.14, len, 1, 5);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const yy = p.getY(k) + len / 2;
        p.setX(k, p.getX(k) + Math.sin(yy * 2.4 + i) * 0.25 + yy * 0.32);
      }
      geo.computeVertexNormals();
      const blade = new THREE.Mesh(geo, seaWeedMat);
      blade.position.y = len / 2;
      blade.position.x = rr(-0.25, 0.25);
      blade.position.z = rr(-0.25, 0.25);
      blade.rotation.y = rand() * 3;
      g.add(blade);
    }
    scene.add(g);
    seaweeds.push({ g, ph: rand() * 6 });
  });
  onUpdate((t) => {
    for (const s of seaweeds) {
      s.g.rotation.z = Math.sin(t * 1.25 + s.ph) * 0.16 - 0.12;
      s.g.rotation.x = Math.sin(t * 0.9 + s.ph) * 0.1;
    }
  });

  // ---- small fish hiding among tire & rocks ----
  const fishColors = [0xf2b34f, 0xdbe7ee, 0xe98a4f, 0x7fc2cb];
  const fishList = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const mat = toon(fishColors[i % fishColors.length]);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat);
    body.scale.set(1.7, 0.8, 0.55);
    g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), mat);
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.22;
    tail.scale.z = 0.3;
    g.add(tail);
    const spots = [
      [8.4, -2.45, 10.2], [9.8, -2.35, 11.3], [5.6, -2.4, 12.1], [11.6, -2.2, 6.8],
      [10.9, -2.4, 9.4], [6.8, -2.5, 11.8], [11.8, -2.3, 11.5], [4.6, -2.45, 12.3], [9.3, -2.55, 11.8],
    ];
    const [x, y, z] = spots[i];
    g.position.set(x, y, z);
    const base = g.position.clone();
    scene.add(g);
    fishList.push({ g, base, ph: rand() * 6, speed: rr(0.3, 0.7), range: rr(0.35, 0.8) });
  }
  onUpdate((t) => {
    for (const f of fishList) {
      f.g.position.x = f.base.x + Math.sin(t * f.speed + f.ph) * f.range;
      f.g.position.z = f.base.z + Math.cos(t * f.speed * 0.7 + f.ph) * f.range * 0.5;
      f.g.rotation.y = Math.cos(t * f.speed + f.ph) * 0.6 + (Math.cos(t * f.speed + f.ph) > 0 ? 0 : Math.PI);
      f.g.rotation.z = Math.sin(t * 2 + f.ph) * 0.12;
    }
  });

  // ---- suspended ice shards + bubbles in cutaway ----
  const shardMat = new THREE.MeshBasicMaterial({ color: 0xc9eef7, transparent: true, opacity: 0.75 });
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.6 });
  const suspended = [];
  for (let i = 0; i < 42; i++) {
    const x = rr(QUAY_X + 0.6, HALF - 0.4);
    const z = rr(QUAY_Z + 0.6, HALF - 0.4);
    const y = rr(SEABED_Y + 0.3, WATER_Y - 0.15);
    const isBubble = i % 3 === 0;
    const r = isBubble ? rr(0.03, 0.07) : rr(0.05, 0.13);
    const m = new THREE.Mesh(isBubble ? new THREE.SphereGeometry(r, 6, 5) : new THREE.OctahedronGeometry(r, 0), isBubble ? bubbleMat : shardMat);
    m.position.set(x, y, z);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    scene.add(m);
    suspended.push({ m, base: m.position.clone(), ph: rand() * 6, rise: isBubble ? rr(0.15, 0.35) : 0, spin: rr(-0.3, 0.3) });
  }
  onUpdate((t, dt) => {
    for (const s of suspended) {
      s.m.rotation.y += dt * s.spin;
      if (s.rise > 0) {
        s.m.position.y += dt * s.rise;
        if (s.m.position.y > WATER_Y - 0.1) s.m.position.y = SEABED_Y + 0.25;
        s.m.position.x = s.base.x + Math.sin(t * 1.2 + s.ph) * 0.1;
      } else {
        s.m.position.y = s.base.y + Math.sin(t * 0.5 + s.ph) * 0.06;
      }
    }
  });

  // ice bits at surface (cutaway line)
  const bits = [];
  for (let i = 0; i < 28; i++) {
    const alongX = i % 2 === 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(rr(0.25, 0.7), 0.05, rr(0.15, 0.35)), shardMat);
    if (alongX) m.position.set(rr(QUAY_X + 0.4, HALF - 0.2), WATER_Y + 0.04, HALF - rr(0.1, 0.9));
    else m.position.set(HALF - rr(0.1, 0.9), WATER_Y + 0.04, rr(QUAY_Z + 0.4, HALF - 0.2));
    m.rotation.y = rand() * 3;
    scene.add(m);
    bits.push({ m, ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const b of bits) {
      b.m.position.y = WATER_Y + 0.04 + Math.sin(t * 1.4 + b.ph) * 0.03;
      b.m.rotation.y += 0.002;
    }
  });
}

function makeTetrapod(size = 0.75) {
  const g = new THREE.Group();
  const mat = toon(0x9aa5ab);
  const core = new THREE.Mesh(new THREE.SphereGeometry(size * 0.34, 8, 6), mat);
  core.castShadow = true;
  g.add(core);
  const dirs = [
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.94, -0.33, 0),
    new THREE.Vector3(-0.47, -0.33, 0.82), new THREE.Vector3(-0.47, -0.33, -0.82),
  ];
  for (const d of dirs) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.16, size * 0.28, size * 0.95, 6), mat);
    leg.position.copy(d).multiplyScalar(size * 0.48);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    leg.castShadow = true;
    g.add(leg);
  }
  // snow on top faces
  const snow = snowMound(size * 0.55, size * 0.3, size * 0.55, PAL.snow, true);
  snow.position.y = size * 0.5;
  g.add(snow);
  outline(core, 45);
  return g;
}

function buildBreakwaterAndLighthouse(scene) {
  // short breakwater from back arm end into water at x=10.4, z -7..-1.8
  const bwMat = toon(PAL.concrete);
  const bw = box(1.75, 1.0, 5.4, bwMat, { pos: [10.4, -0.42, -4.4] });
  outline(bw, 40);
  scene.add(bw);
  // block seams
  for (let i = 0; i < 5; i++) {
    scene.add(box(1.78, 0.05, 0.06, toon(PAL.concreteDark), { pos: [10.4, 0.02, -6.6 + i * 1.1], cast: false }));
  }
  // snow top
  const bwSnow = snowMound(0.95, 0.28, 2.9, PAL.snow, true);
  bwSnow.position.set(10.4, 0.22, -4.4);
  scene.add(bwSnow);
  const bwSnow2 = snowMound(0.9, 0.24, 1.6, PAL.snow, true);
  bwSnow2.position.set(10.45, 0.24, -2.6);
  scene.add(bwSnow2);
  addIcicleRow(scene, 9.55, -0.1, -6.7, 9.55, -2.0, 8, { len: 0.35 });
  // tetrapods around breakwater and base corner
  const tps = [
    [9.2, -1.75, 0.8, 0.3, 0.8], [11.6, -2.2, 0.7, 1.1, 0.4], [8.8, -6.3, 0.75, 0.2, 1.0],
    [11.6, 11.9, 0.8, 0.7, 0.6], [10.6, 12.0, 0.65, 0.2, 1.7], [12.0, 10.7, 0.72, 1.2, 0.1],
    [10.2, 12.2, 0.55, 2.0, 2.2],
  ];
  for (const [x, z, s, ry, rx] of tps) {
    const tp = makeTetrapod(s);
    tp.position.set(x, WATER_Y + s * 0.28, z);
    tp.rotation.set(rx, ry, 0.1);
    scene.add(tp);
  }

  // lighthouse at breakwater tip
  const lh = new THREE.Group();
  lh.position.set(10.4, 0.1, -1.55);
  const white = toon(0xf0f4f6);
  const red = toon(0xc93b32);
  // tapered tower in bands: total 3.3 tall, base radius .52 top .34
  const bands = 4;
  for (let i = 0; i < bands; i++) {
    const h = 0.78;
    const rBot = 0.52 - i * 0.045;
    const rTop = 0.52 - (i + 1) * 0.045;
    const seg = cyl(rTop, rBot, h, i % 2 === 0 ? white : red, 16, { pos: [0, 0.45 + i * h + h / 2, 0] });
    outline(seg, 40);
    lh.add(seg);
  }
  // base platform snow
  const lhBase = cyl(0.7, 0.75, 0.35, toon(PAL.concrete), 14, { pos: [0, 0.28, 0] });
  lh.add(lhBase);
  const lhSnow = snowMound(0.72, 0.18, 0.72, PAL.snow, true);
  lhSnow.position.y = 0.48;
  lh.add(lhSnow);
  // gallery
  const gallery = cyl(0.58, 0.5, 0.12, toon(0x2b323a), 14, { pos: [0, 3.72, 0] });
  lh.add(gallery);
  // railing
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    lh.add(cyl(0.018, 0.018, 0.34, toon(0x232a32), 5, { pos: [Math.cos(a) * 0.55, 3.94, Math.sin(a) * 0.55] }));
  }
  lh.add(torus(0.55, 0.02, toon(0x232a32), { pos: [0, 4.1, 0], rot: [Math.PI / 2, 0, 0] }));
  // lantern room: glass cylinder + warm glowing core
  const glowCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.56, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8 })
  );
  glowCore.position.y = 4.06;
  lh.add(glowCore);
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.6, 12),
    new THREE.MeshBasicMaterial({ color: 0x9fd0e0, transparent: true, opacity: 0.24, depthWrite: false })
  );
  lanternGlass.position.y = 4.06;
  lh.add(lanternGlass);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    lh.add(cyl(0.025, 0.025, 0.62, toon(0x242b32), 5, { pos: [Math.cos(a) * 0.41, 4.06, Math.sin(a) * 0.41] }));
  }
  // cap & snow
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.55, 12), toon(0xb5372f));
  cap.position.y = 4.62;
  cap.castShadow = true;
  lh.add(cap);
  const capSnow = snowMound(0.5, 0.16, 0.5, PAL.snow, true);
  capSnow.position.y = 4.86;
  lh.add(capSnow);
  lh.add(sph(0.07, toon(0x2a3038), { pos: [0, 4.98, 0] }));
  // big warm glow sprite
  const lhGlow = makeGlow(0xffe0a0, 3.4, 0.95);
  lhGlow.position.y = 4.08;
  lh.add(lhGlow);
  // icicles on gallery
  addIcicleRow(lh, -0.5, 3.68, 0.2, 0.5, 3.68, 6, { len: 0.32, thick: 0.04 });
  scene.add(lh);
  // warm point light at lighthouse
  const lhLight = new THREE.PointLight(0xffd28a, 14, 14, 1.8);
  lhLight.position.set(10.4, 4.1, -1.55);
  scene.add(lhLight);

  // rotating beams (two opposite cones)
  const beamGroup = new THREE.Group();
  beamGroup.position.set(10.4, 4.08, -1.55);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xfff2d0) }, uOpacity: { value: 0.3 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ float a = pow(clamp(vUv.y, 0.0, 1.0), 1.8) * uOpacity; gl_FragColor = vec4(uColor, a); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  for (const dir of [1, -1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 9.5, 20, 1, true), beamMat);
    // cone points along +y by default; rotate to horizontal along x, apex at origin
    cone.rotation.z = dir * Math.PI / 2;
    cone.position.x = dir * 4.75;
    cone.position.y = 0;
    beamGroup.add(cone);
  }
  scene.add(beamGroup);
  env.lighthouseBeam = beamGroup;
  onUpdate((t) => {
    beamGroup.rotation.y = t * 0.55;
    const pulse = 0.85 + Math.sin(t * 2.1) * 0.15;
    lhGlow.material.opacity = 0.85 * pulse;
  });

  // ---- distant long breakwater along right edge into fog ----
  const farBw = box(1.0, 0.75, 10.5, toon(0x6a7580), { pos: [12.45, -0.42, 6.8] });
  scene.add(farBw);
  const farSnow = snowMound(0.55, 0.18, 5.0, PAL.snow, true);
  farSnow.position.set(12.45, 0.02, 6.8);
  scene.add(farSnow);
  for (let i = 0; i < 4; i++) {
    const tp = makeTetrapod(0.5);
    tp.position.set(11.8 + rr(-0.2, 0.2), WATER_Y + 0.1, 3.2 + i * 2.4);
    tp.rotation.y = rand() * 4;
    scene.add(tp);
  }
  // spray plumes at distant breakwater handled in fx

  // buoys in water
  const buoys = [];
  const buoyData = [
    [4.8, 7.6, 0xc84d35, '12'], [1.4, 10.6, 0xd26a3c, '07'], [7.6, 2.4, 0xb93f31, '23'],
  ];
  for (const [x, z, col, num] of buoyData) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 9), toon(col));
    b.scale.y = 1.15;
    b.position.y = 0.1;
    b.castShadow = true;
    g.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.14, 12), toon(0xe9edf0));
    band.position.y = 0.12;
    g.add(band);
    const cap = snowMound(0.28, 0.14, 0.28, PAL.snow, true);
    cap.position.y = 0.46;
    g.add(cap);
    const pole = cyl(0.025, 0.025, 0.55, toon(0x2a3038), 6, { pos: [0, 0.75, 0] });
    g.add(pole);
    g.add(sph(0.07, toon(0xd64036), { pos: [0, 1.02, 0] }));
    const numTex = canvasTex(128, 96, (ctx, w, h) => {
      ctx.fillStyle = '#00000000'; ctx.clearRect(0, 0, w, h);
      ctx.font = 'bold 70px sans-serif'; ctx.fillStyle = '#f2f0e8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(num, w / 2, h / 2);
    });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
    label.position.set(0, 0.1, 0.345);
    g.add(label);
    g.position.set(x, WATER_Y, z);
    scene.add(g);
    buoys.push({ g, base: new THREE.Vector3(x, WATER_Y, z), ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const b of buoys) {
      b.g.position.y = b.base.y + 0.08 + Math.sin(t * 1.8 + b.ph) * 0.14;
      b.g.rotation.x = Math.sin(t * 1.6 + b.ph) * 0.2;
      b.g.rotation.z = Math.cos(t * 1.3 + b.ph) * 0.22;
    }
  });
  env.buoys = buoys;
}

function makeHouse(w, h, d, opts = {}) {
  const g = new THREE.Group();
  const wallMat = toon(opts.wall || 0x5b5148);
  const trimMat = toon(0x352f2b);
  const walls = box(w, h, d, wallMat, { pos: [0, h / 2, 0] });
  outline(walls, 32);
  g.add(walls);
  // wooden beams
  g.add(box(w + 0.05, 0.1, d + 0.05, trimMat, { pos: [0, h * 0.55, 0], cast: false }));
  // gable roof prism (two slanted planes as boxes)
  const roofH = h * 0.55;
  const roofLen = d * 1.22;
  const slope = Math.sqrt((w / 2) ** 2 + roofH ** 2);
  const ang = Math.atan2(roofH, w / 2);
  for (const s of [-1, 1]) {
    const roofMat = toon(0x3e4650);
    const r = box(slope * 1.08, 0.16, roofLen, roofMat, {
      pos: [s * w / 4, h + roofH / 2 - 0.02, 0],
      rot: [0, 0, -s * ang],
    });
    outline(r, 35);
    g.add(r);
    // thick snow slab on roof
    const snow = box(slope * 1.04, 0.26 + rr(-0.03, 0.05), roofLen * 0.99, toon(PAL.snow), {
      pos: [s * w / 4 - s * 0.05, h + roofH / 2 + 0.2, 0],
      rot: [0, 0, -s * ang],
      cast: false,
    });
    g.add(snow);
    // snow lip along roof eave
    const eaveSnow = box(0.3, 0.16, roofLen, PAL.snow, { pos: [s * (w / 2 - 0.06), h + 0.14, 0], cast: false });
    g.add(eaveSnow);
  }
  // ridge snow
  const ridge = snowMound(0.34, 0.26, roofLen * 1.02, PAL.snow, true);
  ridge.position.set(0, h + roofH + 0.18, 0);
  g.add(ridge);
  // icicles along front eave
  addIcicleRow(g, -w / 2, h - 0.02, d / 2 + 0.08, w / 2, d / 2 + 0.08, Math.max(4, Math.round(w * 2.2)), { len: 0.42, thick: 0.05 });
  addIcicleRow(g, -w / 2, h - 0.02, -d / 2 - 0.08, w / 2, -d / 2 - 0.08, Math.max(4, Math.round(w * 2)), { len: 0.36, thick: 0.05 });

  // warm windows (front +z and side +x)
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const frameMat = toon(0x2d2824);
  function windowOn(face, x, y, ww, wh) {
    const frame = box(ww + 0.14, wh + 0.14, 0.08, frameMat, { pos: [x, y, face === 'z' ? d / 2 + 0.04 : 0], cast: false });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), winMat);
    if (face === 'z') {
      pane.position.set(x, y, d / 2 + 0.09);
      g.add(frame, pane);
    } else {
      frame.rotation.y = Math.PI / 2;
      frame.position.x = w / 2 + 0.04;
      pane.rotation.y = Math.PI / 2;
      pane.position.set(w / 2 + 0.09, y, x);
      g.add(frame, pane);
    }
    // window cross
    if (face === 'z') {
      g.add(box(0.05, wh, 0.04, frameMat, { pos: [x, y, d / 2 + 0.11], cast: false }));
      g.add(box(ww, 0.05, 0.04, frameMat, { pos: [x, y, d / 2 + 0.11], cast: false }));
    } else {
      g.add(box(0.04, wh, 0.05, frameMat, { pos: [w / 2 + 0.11, y, x], cast: false }));
      g.add(box(0.04, 0.05, ww, frameMat, { pos: [w / 2 + 0.11, y, x], cast: false }));
    }
    // warm glow
    const glow = makeGlow(0xffc870, 1.6, 0.35);
    glow.position.set(face === 'z' ? x : w / 2 + 0.3, y, face === 'z' ? d / 2 + 0.3 : x);
    g.add(glow);
  }
  windowOn('z', -w * 0.22, h * 0.52, 0.62, 0.72);
  windowOn('z', w * 0.24, h * 0.52, 0.62, 0.72);
  windowOn('x', 0, h * 0.52, 0.62, 0.72);
  if (opts.chimney) {
    const ch = box(0.32, 1.0, 0.32, toon(0x4e545c), { pos: [w * 0.28, h + roofH * 0.75, -d * 0.2] });
    outline(ch, 35);
    g.add(ch);
    const snowCh = snowMound(0.28, 0.14, 0.28, PAL.snow, true);
    snowCh.position.set(w * 0.28, h + roofH * 0.75 + 0.55, -d * 0.2);
    g.add(snowCh);
  }
  // door
  g.add(box(0.62, 1.25, 0.08, toon(0x3a2a1f), { pos: [-w * 0.28, 0.68, d / 2 + 0.05] }));
  return g;
}

function makeBentTree(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = toon(0x3a3836);
  const snowMat = toon(PAL.snow);
  // bent trunk segments leaning +x
  let y = 0, x = 0;
  const segs = 4;
  const branchData = [];
  for (let i = 0; i < segs; i++) {
    const h = 0.85 * scale;
    const lean = 0.22 + i * 0.12;
    const seg = cyl(0.09 * scale * (1 - i * 0.14), 0.13 * scale * (1 - i * 0.12), h, trunkMat, 7, {
      pos: [x + Math.sin(lean) * h / 2, y + Math.cos(lean) * h / 2, 0],
      rot: [0, 0, -lean],
    });
    g.add(seg);
    x += Math.sin(lean) * h;
    y += Math.cos(lean) * h;
    if (i >= 1) {
      for (const s of [-1, 1]) {
        const bl = (0.75 - i * 0.08) * scale;
        const br = cyl(0.035 * scale, 0.055 * scale, bl, trunkMat, 5, {
          pos: [x + s * bl * 0.34, y + bl * 0.18, (i % 2 ? 0.25 : -0.25) * scale],
          rot: [0.25, 0, -s * (0.95 + i * 0.08)],
        });
        g.add(br);
        branchData.push([x + s * bl * 0.62, y + bl * 0.3, (i % 2 ? 0.25 : -0.25) * scale, bl]);
      }
    }
  }
  // snow clumps on branches & top
  for (const [bx, by, bz, bl] of branchData) {
    const m = snowMound(bl * 0.58, bl * 0.2, bl * 0.44, PAL.snow, true);
    m.position.set(bx, by - 0.02, bz);
    g.add(m);
  }
  const topSnow = snowMound(0.62 * scale, 0.26 * scale, 0.52 * scale, PAL.snow, true);
  topSnow.position.set(x, y + 0.05, 0);
  g.add(topSnow);
  return { g, snowClumps: branchData.length };
}

function buildHillside(scene) {
  // snowy hill backdrop at back-left corner
  const hill = snowMound(5.2, 2.4, 4.3, PAL.snow, true);
  hill.position.set(-10.6, -0.65, -11.4);
  scene.add(hill);
  const hill2 = snowMound(3.8, 1.7, 3.2, PAL.snow, true);
  hill2.position.set(-8.4, -0.55, -12.1);
  scene.add(hill2);
  // retaining rock wall facing water
  const rockMat = toon(0x5c646b);
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.55, 0.85), 0), rockMat);
    r.position.set(-12.2 + i * 1.25, 0.2 + rr(-0.1, 0.25), -8.5 + rr(-0.2, 0.2));
    r.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    r.scale.y = rr(0.7, 1.1);
    r.castShadow = true;
    r.receiveShadow = true;
    outline(r, 35);
    scene.add(r);
  }
  // snow on rocks
  for (let i = 0; i < 6; i++) {
    const m = snowMound(rr(0.6, 1.0), 0.22, 0.65, PAL.snow, true);
    m.position.set(-11.9 + i * 1.3, 0.72 + rr(-0.1, 0.18), -8.55);
    scene.add(m);
  }

  // houses on slope
  const h1 = makeHouse(2.7, 1.7, 2.3, { wall: 0x544a42, chimney: true });
  h1.position.set(-11.2, 1.2, -10.9);
  h1.rotation.y = 0.18;
  scene.add(h1);
  const h2 = makeHouse(2.9, 1.9, 2.4, { wall: 0x4f4842, chimney: true });
  h2.position.set(-8.4, 0.62, -10.6);
  h2.rotation.y = -0.12;
  scene.add(h2);
  const h3 = makeHouse(2.4, 1.6, 2.1, { wall: 0x574d44, chimney: false });
  h3.position.set(-9.9, 1.62, -12.35);
  h3.rotation.y = 0.05;
  scene.add(h3);

  // warm lights for houses
  const houseLight = new THREE.PointLight(0xffc06a, 8, 9, 2);
  houseLight.position.set(-9.8, 2.0, -9.5);
  scene.add(houseLight);

  // trees bent by wind
  const treePositions = [
    [-12.0, 1.9, -9.7, 1.05], [-6.9, 0.75, -11.6, 0.95],
    [-11.7, 1.1, -12.3, 0.85], [-7.6, 0.85, -9.2, 0.7],
  ];
  const trees = [];
  for (const [x, y, z, s] of treePositions) {
    const { g } = makeBentTree(s);
    g.position.set(x, y, z);
    g.rotation.y = rr(-0.5, 0.5);
    scene.add(g);
    trees.push({ g, ph: rand() * 6, amp: rr(0.05, 0.11) });
  }
  onUpdate((t) => {
    for (const tr of trees) {
      tr.g.rotation.z = Math.sin(t * 0.9 + tr.ph) * tr.amp + 0.08;
      tr.g.rotation.x = Math.sin(t * 0.7 + tr.ph) * tr.amp * 0.4;
    }
  });

  // smoke from chimneys
  const smokeTex = canvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTex, color: 0xaebdcb, transparent: true, opacity: 0.32, depthWrite: false });
  const smokes = [];
  for (const basePos of [[-10.45, 3.6, -11.4], [-7.65, 3.0, -11.1]]) {
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(smokeMat.clone());
      s.position.set(...basePos);
      s.scale.setScalar(0.8);
      scene.add(s);
      smokes.push({ s, base: new THREE.Vector3(...basePos), ph: i / 5 });
    }
  }
  onUpdate((t) => {
    for (const sm of smokes) {
      const life = (t * 0.16 + sm.ph) % 1;
      sm.s.position.set(sm.base.x + life * 2.2, sm.base.y + life * 2.4, sm.base.z - life * 0.5);
      sm.s.scale.setScalar(0.5 + life * 1.5);
      sm.s.material.opacity = 0.45 * (1 - life) * Math.min(1, life * 4);
    }
  });

  // picket fence in front of hill
  const fenceMat = toon(0x4a3d32);
  for (let i = 0; i < 9; i++) {
    const x = -12.4 + i * 0.75;
    const post = box(0.08, 0.55, 0.08, fenceMat, { pos: [x, 0.38, -8.15 + Math.sin(i) * 0.1] });
    scene.add(post);
    scene.add(snowMound(0.16, 0.08, 0.16, PAL.snow, true).translateX(x).translateY(0.68).translateZ(-8.15));
  }
  scene.add(box(6.2, 0.07, 0.07, fenceMat, { pos: [-9.4, 0.48, -8.12], cast: false }));
  scene.add(box(6.2, 0.07, 0.07, fenceMat, { pos: [-9.4, 0.28, -8.12], cast: false }));
}

export function buildBase(scene) {
  buildBaseAndQuay(scene);
  buildWaterAndUnderwater(scene);
  buildBreakwaterAndLighthouse(scene);
  buildHillside(scene);
}
