import * as THREE from 'three';
import {
  PAL, toon, basic, box, cyl, sph, torus, outline, snowMound, snowSlab,
  canvasTex, addIcicleRow, onUpdate, rand, rr, makeGlow, makeRope
} from './util.js';
import { WATER_Y } from './base.js';

export const propRefs = {
  lamps: [],
  umbrella: null,
  gullFlyer: null,
  windsock: null,
  wirePoints: [],
  vending: null,
};

function makeBollard(x, z, withRope = false) {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);
  const iron = toon(0x242930);
  const base = cyl(0.25, 0.28, 0.12, iron, 12, { pos: [0, 0.06, 0] });
  const body = cyl(0.14, 0.19, 0.52, iron, 12, { pos: [0, 0.37, 0] });
  const cap = sph(0.2, iron, { pos: [0, 0.68, 0], scale: [1, 0.72, 1] });
  const neck = torus(0.21, 0.07, iron, { pos: [0, 0.55, 0], rot: [Math.PI / 2, 0, 0] });
  g.add(base, body, cap, neck);
  outline(base, 40); outline(body, 40);
  // snow cap
  const snow = snowMound(0.2, 0.13, 0.2, PAL.snow, true);
  snow.position.y = 0.82;
  g.add(snow);
  // frost
  const frost = snowMound(0.16, 0.05, 0.16, PAL.snow, true);
  frost.position.y = 0.73;
  g.add(frost);
  if (withRope) {
    for (let i = 0; i < 2; i++) {
      const coil = torus(0.2 + i * 0.025, 0.035, toon(0xcfc5a8), { pos: [0, 0.42 + i * 0.05, 0], rot: [Math.PI / 2, 0, 0] });
      g.add(coil);
    }
  }
  return g;
}

export function buildBollards(scene) {
  const backX = [1.7, 3.4, 5.05, 6.4, 7.7, 9.5, 11.7, 12.5];
  const leftZ = [-6.2, -4.5, -1.6, 0.2, 1.9, 2.85, 5.2, 7.9, 9.5, 11.2, 12.3];
  const boatBollards = new Set(['1.7,-7.34', '6.4,-7.34', '7.7,-7.34', '11.7,-7.34', '-3.34,-1.6', '-3.34,1.9', '-3.34,7.9', '-3.34,11.2']);
  for (const x of backX) {
    const g = makeBollard(x, -7.34, boatBollards.has(`${x},-7.34`));
    scene.add(g);
  }
  for (const z of leftZ) {
    const g = makeBollard(-3.34, z, boatBollards.has(`-3.34,${z}`));
    scene.add(g);
  }
}

function makeLampPost(scene, x, z, phase = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.1, z);
  const iron = toon(0x272d34);
  // base & pole
  const base = cyl(0.24, 0.32, 0.25, iron, 10, { pos: [0, 0.12, 0] });
  outline(base, 40);
  g.add(base);
  g.add(cyl(0.07, 0.11, 4.0, iron, 8, { pos: [0, 2.15, 0] }));
  // decorative band
  g.add(cyl(0.13, 0.13, 0.08, toon(0x4a535c), 8, { pos: [0, 1.2, 0] }));
  g.add(snowMound(0.24, 0.1, 0.24, PAL.snow, true).translateY(0.3));
  // top ring shade
  const ringY = 4.28;
  const ring = torus(0.54, 0.07, iron, { pos: [0, ringY, 0], rot: [Math.PI / 2, 0, 0] });
  g.add(ring);
  const glowRing = torus(0.46, 0.045, basic(0xffdf9e), { pos: [0, ringY - 0.06, 0], rot: [Math.PI / 2, 0, 0], cast: false });
  g.add(glowRing);
  // arm connecting pole to ring
  g.add(box(0.5, 0.06, 0.06, iron, { pos: [0.25, ringY + 0.06, 0] }));
  g.add(cyl(0.06, 0.08, 0.34, iron, 6, { pos: [0, ringY + 0.2, 0] }));
  // bulb
  const bulb = sph(0.16, basic(0xfff2c8), { pos: [0, ringY - 0.02, 0], cast: false });
  g.add(bulb);
  // snow cap on ring (arc)
  const snowRing = torus(0.54, 0.085, toon(PAL.snow), { pos: [0, ringY + 0.045, 0], rot: [Math.PI / 2, 0, 0], arc: Math.PI * 0.9 });
  g.add(snowRing);
  const topSnow = snowMound(0.2, 0.12, 0.2, PAL.snow, true);
  topSnow.position.set(0, ringY + 0.38, 0);
  g.add(topSnow);
  // icicles from ring
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const len = 0.2 + rand() * 0.28;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.04, len, 5), new THREE.MeshToonMaterial({ color: 0xbfe8f6, transparent: true, opacity: 0.85 }));
    ic.rotation.x = Math.PI;
    ic.position.set(Math.cos(a) * 0.54, ringY - 0.07 - len / 2, Math.sin(a) * 0.54);
    g.add(ic);
  }
  // glow
  const glow = makeGlow(0xffc470, 3.8, 0.8);
  glow.position.set(0, ringY - 0.05, 0);
  g.add(glow);
  // downward cone light
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 3.8, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  cone.position.set(0, ringY - 2.0, 0);
  g.add(cone);
  const light = new THREE.PointLight(0xffc470, 26, 11, 1.8);
  light.position.set(0, ringY - 0.2, 0);
  g.add(light);
  scene.add(g);
  const ref = { g, light, glow, bulb, glowRing, cone, baseIntensity: 26, fl: 1, phase };
  propRefs.lamps.push(ref);
  return ref;
}

function makeWire(scene, a, b, sag, snowCount = 5) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const p = new THREE.Vector3().lerpVectors(a, b, u);
    p.y -= Math.sin(u * Math.PI) * sag;
    pts.push(p);
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color: 0x1e252d });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  const snowBlobs = [];
  const snowMat = toon(PAL.snow);
  for (let i = 0; i < snowCount; i++) {
    const t = (i + 0.6) / (snowCount + 0.4);
    const m = snowMound(0.07, 0.035, 0.07, PAL.snow, true);
    m.position.lerpVectors(a, b, t);
    m.position.y -= Math.sin(t * Math.PI) * sag + 0.02;
    scene.add(m);
    snowBlobs.push({ m, t });
  }
  const wire = { line, geo, a: a.clone(), b: b.clone(), sag, snowBlobs, basePts: pts.map(p => p.clone()), ph: rand() * 6 };
  propRefs.wirePoints.push(wire);
  return wire;
}

export function buildLampsAndWires(scene) {
  const p1 = makeLampPost(scene, -4.25, -5.35, 0);
  const p2 = makeLampPost(scene, -4.35, 10.55, 2.1);
  const p3 = makeLampPost(scene, 11.9, -8.4, 4.0);
  // wires
  const topP1 = new THREE.Vector3(-4.25, 4.55, -5.35);
  const topP2 = new THREE.Vector3(-4.35, 4.55, 10.55);
  const topP3 = new THREE.Vector3(11.9, 4.55, -8.4);
  makeWire(scene, topP1, topP2, 0.55, 5);
  makeWire(scene, topP1, topP3, 0.9, 7);
  makeWire(scene, topP1, new THREE.Vector3(-7.75, 3.15, -1.2), 0.35, 3);
  makeWire(scene, topP2, new THREE.Vector3(-7.75, 3.1, 6.9), 0.3, 3);
  makeWire(scene, topP3, new THREE.Vector3(12.4, -0.05, 2.5), 0.5, 2);
  onUpdate((t, dt) => {
    // wind sway wired
    for (const w of propRefs.wirePoints) {
      const arr = w.geo.attributes.position.array;
      const sway = Math.sin(t * 1.4 + w.ph) * 0.12;
      for (let i = 0; i < 13; i++) {
        const base = w.basePts[i];
        const u = i / 12;
        const s = Math.sin(u * Math.PI);
        arr[i * 3] = base.x + s * sway * 0.4;
        arr[i * 3 + 1] = base.y + s * Math.sin(t * 1.9 + w.ph + u * 3) * 0.06;
        arr[i * 3 + 2] = base.z + s * sway;
      }
      w.geo.attributes.position.needsUpdate = true;
      for (const sb of w.snowBlobs) {
        const idx = Math.round(sb.t * 12);
        sb.m.position.x = arr[idx * 3];
        sb.m.position.y = arr[idx * 3 + 1] + 0.03;
        sb.m.position.z = arr[idx * 3 + 2];
      }
    }
  });
  return [p1, p2, p3];
}

export function buildCrates(scene) {
  // stacked white fish boxes & blue crates under tarp near warehouse/waiting room gap
  const g = new THREE.Group();
  g.position.set(-6.75, 0.12, 0.55);
  g.rotation.y = 0.12;
  const white = toon(0xe6ecef);
  const blue = toon(0x2e659c);
  // bottom layer 2x2
  for (let ix = 0; ix < 2; ix++) for (let iz = 0; iz < 2; iz++) {
    const b = box(0.62, 0.32, 0.42, (ix + iz) % 2 ? white : blue, { pos: [(ix - 0.5) * 0.66, 0.16, (iz - 0.5) * 0.46] });
    outline(b, 35); g.add(b);
  }
  // second layer
  for (let ix = 0; ix < 2; ix++) {
    const b = box(0.62, 0.32, 0.42, ix ? white : white, { pos: [(ix - 0.5) * 0.66, 0.48, 0.02] });
    outline(b, 35); g.add(b);
  }
  // top blue crate
  const top = box(0.6, 0.3, 0.42, blue, { pos: [-0.2, 0.8, 0] });
  outline(top, 35); g.add(top);
  // snow in cracks
  for (const [sx, sy, sz, w, h, d] of [[-0.2, 0.68, 0.06, 0.5, 0.1, 0.2], [0.32, 0.68, -0.04, 0.45, 0.1, 0.2]]) {
    const sn = snowMound(w, h, d, PAL.snow, true);
    sn.position.set(sx, sy, sz); g.add(sn);
  }
  const topSnow = snowSlab(1.25, 0.12, 0.82, PAL.snow);
  topSnow.position.set(0, 1.04, 0);
  topSnow.rotation.z = -0.03;
  g.add(topSnow);
  // tarp draped over the stack
  const tarpMat = toon(PAL.tarpBlue);
  const tarpTop = box(1.36, 0.05, 0.92, tarpMat, { pos: [0, 1.0, 0], rot: [0, 0, -0.03] });
  outline(tarpTop, 40);
  g.add(tarpTop);
  const tarpSide = box(0.05, 0.55, 0.9, tarpMat, { pos: [0.71, 0.76, 0], rot: [0, 0, -0.08] });
  g.add(tarpSide);
  const tarpSide2 = box(1.34, 0.5, 0.05, tarpMat, { pos: [0, 0.76, 0.47], rot: [0.06, 0, 0] });
  g.add(tarpSide2);
  // snow on tarp
  const ts = snowMound(0.5, 0.12, 0.4, PAL.snow, true);
  ts.position.set(-0.05, 1.13, 0);
  g.add(ts);
  // ropes over tarp
  for (const rx of [-0.42, 0.05, 0.45]) {
    g.add(box(0.03, 0.52, 0.95, toon(0xd8cfb2), { pos: [rx, 0.8, 0], cast: false }));
  }
  // flapping tarp corner (animated)
  const flapG = new THREE.Group();
  flapG.position.set(0.7, 0.98, 0.46);
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.38, 3, 3), new THREE.MeshToonMaterial({ color: PAL.tarpBlue, side: THREE.DoubleSide }));
  flap.position.set(0.18, -0.16, 0.04);
  flapG.add(flap);
  const flapSnow = snowMound(0.14, 0.04, 0.1, PAL.snow, true);
  flapSnow.position.set(0.15, -0.02, 0.05);
  flapG.add(flapSnow);
  g.add(flapG);
  onUpdate((t) => {
    const gust = 0.6 + 0.4 * Math.sin(t * 0.35);
    flapG.rotation.z = -0.3 + Math.sin(t * 7.5) * 0.38 * gust + Math.sin(t * 13.1) * 0.18 * gust;
    flapG.rotation.y = 0.3 + Math.sin(t * 9.3) * 0.3 * gust;
    flap.scale.y = 1 + Math.sin(t * 11) * 0.12;
  });
  scene.add(g);
  // second smaller stack on back arm near breakwater
  const g2 = new THREE.Group();
  g2.position.set(2.2, 0.12, -9.2);
  g2.rotation.y = -0.1;
  for (let i = 0; i < 2; i++) {
    const b = box(0.62, 0.32, 0.42, i ? blue : white, { pos: [0, 0.16 + i * 0.03, i * 0.46] });
    outline(b, 35); g2.add(b);
  }
  const top2 = box(0.62, 0.32, 0.42, white, { pos: [0, 0.48, 0.2] });
  outline(top2, 35); g2.add(top2);
  const sn2 = snowMound(0.34, 0.12, 0.24, PAL.snow, true);
  sn2.position.set(0, 0.68, 0.2); g2.add(sn2);
  scene.add(g2);
}

export function buildNetRack(scene) {
  const g = new THREE.Group();
  g.position.set(-5.35, 0.1, -5.65);
  g.rotation.y = 0.35;
  const wood = toon(0x5a4634);
  // A-frame
  for (const sx of [-0.8, 0.8]) {
    g.add(cyl(0.055, 0.07, 1.8, wood, 6, { pos: [sx, 0.9, -0.3], rot: [-0.25, 0, 0] }));
    g.add(cyl(0.055, 0.07, 1.8, wood, 6, { pos: [sx, 0.9, 0.3], rot: [0.25, 0, 0] }));
  }
  g.add(box(1.9, 0.09, 0.11, wood, { pos: [0, 1.72, 0] }));
  const topSnow = snowMound(0.95, 0.12, 0.16, PAL.snow, true);
  topSnow.position.set(0, 1.83, 0);
  g.add(topSnow);
  // net mesh texture
  const netTex = canvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(42,72,64,0.95)'; ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(i * 16, 0); ctx.lineTo(i * 16, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 16); ctx.lineTo(w, i * 16); ctx.stroke();
    }
  });
  const netMat = new THREE.MeshToonMaterial({ map: netTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x9fb2a4 });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.05, 4, 3), netMat);
  // drape vertices
  const np = net.geometry.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i), y = np.getY(i);
    np.setZ(i, Math.sin((x + 0.75) * 2.2) * 0.12 + Math.cos(y * 2) * 0.08);
  }
  np.needsUpdate = true;
  net.position.set(0, 1.22, 0.08);
  g.add(net);
  // folded net pile on ground
  const pile = snowMound(0.65, 0.26, 0.5, 0x3c5c52, true);
  pile.position.set(0.4, 0.24, 0.35);
  g.add(pile);
  const pileSnow = snowMound(0.5, 0.14, 0.4, PAL.snow, true);
  pileSnow.position.set(0.38, 0.42, 0.35);
  g.add(pileSnow);
  // rope with floats hanging on frame
  const floatColors = [0xf26a2e, 0xe9eef2, 0xe2b33a, 0xf26a2e, 0xe9eef2, 0x2f669d];
  const floatPositions = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const fx = -0.55 + t * 1.2;
    const fy = 1.55 - Math.sin(t * Math.PI) * 0.42;
    const f = sph(0.11, toon(floatColors[i]), { pos: [fx, fy, 0.22] });
    g.add(f);
    const fs = snowMound(0.09, 0.045, 0.09, PAL.snow, true);
    fs.position.set(fx, fy + 0.11, 0.22);
    g.add(fs);
    floatPositions.push(new THREE.Vector3(fx, fy, 0.22));
  }
  // rope line through floats
  const curve = new THREE.CatmullRomCurve3(floatPositions);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 5, false), toon(0xcfc5a8));
  g.add(rope);
  // icicles on net bar
  addIcicleRow(g, -0.6, 1.66, 0.1, 0.6, 1.1, 5, { len: 0.25, thick: 0.03 });
  scene.add(g);
}

export function buildWinchAndCrane(scene) {
  // rusty hand winch
  const w = new THREE.Group();
  w.position.set(-6.35, 0.12, -5.1);
  w.rotation.y = 0.5;
  const rust = toon(0x8f5032);
  const rustDark = toon(0x5f3522);
  for (const sx of [-0.42, 0.42]) {
    w.add(box(0.1, 0.62, 0.5, rust, { pos: [sx, 0.31, 0] }));
    outline(w.children[w.children.length - 1], 40);
  }
  w.add(box(0.95, 0.1, 0.12, rustDark, { pos: [0, 0.62, 0.18] }));
  // drum
  const drum = cyl(0.22, 0.22, 0.62, rustDark, 12, { pos: [0, 0.46, 0], rot: [0, 0, Math.PI / 2] });
  outline(drum, 40);
  w.add(drum);
  // wound rope
  for (let i = 0; i < 4; i++) {
    const r = torus(0.235, 0.035, toon(0xcfc5a8), { pos: [-0.2 + i * 0.14, 0.46, 0], rot: [0, Math.PI / 2, 0] });
    w.add(r);
  }
  // crank
  const crank = new THREE.Group();
  crank.position.set(0.52, 0.46, 0);
  crank.add(box(0.08, 0.36, 0.06, rustDark, { pos: [0, 0.16, 0] }));
  crank.add(cyl(0.035, 0.035, 0.24, toon(0x3a2a20), 6, { pos: [0, 0.36, 0.14], rot: [Math.PI / 2, 0, 0] }));
  w.add(crank);
  w.add(snowMound(0.3, 0.08, 0.24, PAL.snow, true).translateY(0.65));
  onUpdate((t) => {
    crank.rotation.x = Math.sin(t * 0.4) * 0.25;
  });
  scene.add(w);

  // small davit crane on back arm
  const c = new THREE.Group();
  c.position.set(2.1, 0.12, -8.25);
  const steel = toon(0x7a4d36);
  const steelDark = toon(0x4c3a2f);
  c.add(box(0.7, 0.14, 0.7, steelDark, { pos: [0, 0.07, 0] }));
  c.add(cyl(0.09, 0.12, 2.3, steel, 8, { pos: [0, 1.2, 0] }));
  // jib arm angled out over water (+z)
  const jib = cyl(0.06, 0.085, 2.4, steel, 7, { pos: [0, 2.25, 0.95], rot: [1.0, 0, 0] });
  outline(jib, 40);
  c.add(jib);
  // support strut
  c.add(cyl(0.035, 0.045, 1.2, steelDark, 6, { pos: [0, 1.95, 0.45], rot: [0.55, 0, 0] }));
  // pulley + cable + hook
  const pulley = torus(0.13, 0.04, steelDark, { pos: [0, 3.15, 1.82], rot: [0, Math.PI / 2, 0] });
  c.add(pulley);
  const cableG = new THREE.Group();
  cableG.position.set(0, 3.08, 1.82);
  cableG.add(cyl(0.015, 0.015, 1.0, toon(0x30363c), 4, { pos: [0, -0.5, 0] }));
  const hook = torus(0.11, 0.03, toon(0x4c555c), { pos: [0, -1.05, 0], rot: [0, 0, 0], arc: Math.PI * 1.4 });
  cableG.add(hook);
  c.add(cableG);
  // snow & frost
  c.add(snowMound(0.42, 0.12, 0.42, PAL.snow, true).translateY(0.18));
  const snowArm = snowMound(0.28, 0.08, 0.5, PAL.snow, true);
  snowArm.position.set(0, 2.78, 1.25);
  snowArm.rotation.x = 0.5;
  c.add(snowArm);
  addIcicleRow(c, -0.35, 2.25, 1.2, 0.35, 1.2, 3, { len: 0.25, thick: 0.03 });
  onUpdate((t) => {
    cableG.rotation.z = Math.sin(t * 1.1) * 0.08;
    cableG.rotation.x = Math.sin(t * 0.8 + 1) * 0.06;
  });
  scene.add(c);
}

export function buildLongNetAndBucket(scene) {
  // long-handled landing net leaning on warehouse front wall
  const g = new THREE.Group();
  g.position.set(-7.05, 0.12, -0.65);
  g.rotation.y = 0.05;
  const wood = toon(0x6a5138);
  const pole = cyl(0.035, 0.045, 2.6, wood, 7, { pos: [0, 1.3, 0], rot: [0, 0, -0.18] });
  g.add(pole);
  // hoop & net bag with snow at top
  const hoop = torus(0.34, 0.035, toon(0x4c5a52), { pos: [-0.24, 2.62, 0], rot: [0, 0, 0.2] });
  g.add(hoop);
  const bagTex = canvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(58,92,82,0.95)'; ctx.lineWidth = 4;
    for (let i = -w; i < w * 2; i += 22) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  });
  const bagGeo = new THREE.SphereGeometry(0.3, 14, 9, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bag = new THREE.Mesh(bagGeo, new THREE.MeshBasicMaterial({ map: bagTex, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, color: 0xb9c9c2 }));
  bag.position.set(-0.24, 2.45, 0);
  bag.scale.set(1, 0.9, 1);
  g.add(bag);
  // half-full snow inside net
  const snowBag = snowMound(0.24, 0.17, 0.24, PAL.snow, true);
  snowBag.position.set(-0.24, 2.52, 0);
  g.add(snowBag);
  addIcicleRow(g, -0.5, 2.5, 0, 0, 2.65, 3, { len: 0.2, thick: 0.025 });
  scene.add(g);
  // tipped iron bucket with snow at wall corner
  const bg = new THREE.Group();
  bg.position.set(-7.0, 0.34, 0.05);
  bg.rotation.set(0.4, 0.5, 1.15);
  const bucketMat = toon(0x5a646d);
  const bucket = cyl(0.26, 0.2, 0.46, bucketMat, 12, { openEnded: true });
  const bucketInner = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.44, 12), toon(0x3c454d));
  outline(bucket, 40);
  bg.add(bucket, bucketInner);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), toon(0x444e56));
  bottom.rotation.x = Math.PI / 2; bottom.position.y = -0.23;
  bg.add(bottom);
  const handle = torus(0.26, 0.02, toon(0x8f5032), { pos: [0, 0.22, 0], rot: [Math.PI / 2, 0, 0], arc: Math.PI });
  bg.add(handle);
  // snow inside bucket mouth
  const bsnow = snowMound(0.22, 0.08, 0.22, PAL.snow, true);
  bsnow.position.set(0, 0.18, 0);
  bg.add(bsnow);
  scene.add(bg);
  // spilled snow near bucket
  const spilled = snowMound(0.6, 0.12, 0.45, PAL.snow, true);
  spilled.position.set(-6.7, 0.16, 0.25);
  scene.add(spilled);
}

export function buildSlipwayAndBoat(scene) {
  // sloped concrete slipway into water at foreground-left
  const slipMat = toon(PAL.concrete);
  const slab = box(2.8, 0.16, 2.1, slipMat, { pos: [-2.05, -0.26, 11.85], rot: [0, 0, -0.33] });
  outline(slab, 40);
  scene.add(slab);
  // side curbs
  for (const sz of [10.78, 12.92]) {
    const curb = box(2.8, 0.24, 0.16, toon(PAL.concreteDark), { pos: [-2.05, -0.18, sz], rot: [0, 0, -0.33] });
    scene.add(curb);
  }
  // snow & ice sheets on slipway (sliding strips animated)
  const slideSnows = [];
  const snowMat = toon(PAL.snow);
  for (let i = 0; i < 5; i++) {
    const m = snowMound(rr(0.35, 0.6), 0.1, rr(0.5, 0.9), PAL.snow, true);
    m.position.set(rr(-2.9, -1.2), 0.16, rr(11.2, 12.5));
    m.rotation.z = -0.33;
    scene.add(m);
    slideSnows.push({ m, ph: rand(), speed: rr(0.1, 0.19), x0: -3.0, x1: -0.8, y0: 0.06, y1: -0.66 });
  }
  onUpdate((t) => {
    for (const s of slideSnows) {
      const life = (t * s.speed + s.ph) % 1;
      s.m.position.x = s.x0 + (s.x1 - s.x0) * life;
      const k = (s.m.position.x - s.x0) / (s.x1 - s.x0);
      s.m.position.y = s.y0 + (s.y1 - s.y0) * k + 0.08;
      s.m.material = s.m.material;
    }
  });
  // ice sheen on wet lower slipway
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.9), new THREE.MeshBasicMaterial({ color: 0xbfe7f2, transparent: true, opacity: 0.35, depthWrite: false }));
  sheen.position.set(-1.35, -0.45, 11.85);
  sheen.rotation.set(-Math.PI / 2, 0, -0.33);
  scene.add(sheen);

  // overturned wooden skiff on quay beside slipway
  const g = new THREE.Group();
  g.position.set(-4.85, 0.14, 11.65);
  g.rotation.y = 0.35;
  const woodMat = toon(0x7a5a3d);
  const woodDark = toon(0x4d3725);
  // pointed upturned wooden hull (extruded canoe outline)
  const hs = new THREE.Shape();
  hs.moveTo(0, -1.32);
  hs.bezierCurveTo(0.34, -1.0, 0.52, -0.2, 0.5, 0.45);
  hs.bezierCurveTo(0.46, 0.95, 0.24, 1.26, 0, 1.38);
  hs.bezierCurveTo(-0.24, 1.26, -0.46, 0.95, -0.5, 0.45);
  hs.bezierCurveTo(-0.52, -0.2, -0.34, -1.0, 0, -1.32);
  const hullGeo = new THREE.ExtrudeGeometry(hs, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 2, curveSegments: 8 });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.scale(1, 0.85, 1);
  hullGeo.translate(0, 0.15, 0);
  const hull = new THREE.Mesh(hullGeo, woodMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  outline(hull, 42);
  g.add(hull);
  // plank seams across hull bottom
  for (const sz of [-0.32, -0.1, 0.12, 0.34]) {
    const len = Math.sqrt(Math.max(0.05, 1 - (sz / 0.55) ** 2)) * 2.1;
    g.add(box(len, 0.03, 0.035, woodDark, { pos: [0, 0.68, sz], cast: false }));
  }
  // keel strip along center
  const keel = box(0.09, 0.07, 2.35, woodDark, { pos: [0, 0.71, 0] });
  g.add(keel);
  // gunwale rim strips
  for (const sx of [-0.44, 0.44]) {
    g.add(box(0.08, 0.1, 2.1, woodDark, { pos: [sx, 0.33, 0] }));
  }
  // dark interior underside visible at ends
  const under = box(0.8, 0.22, 2.3, toon(0x3a2a1c), { pos: [0, 0.12, 0] });
  g.add(under);
  // snow on upturned hull bottom
  const hs1 = snowMound(0.72, 0.18, 1.55, PAL.snow, true);
  hs1.position.set(0, 0.78, 0.05);
  g.add(hs1);
  const hs2 = snowMound(0.5, 0.16, 0.9, PAL.snow, true);
  hs2.position.set(-0.08, 0.83, -0.15);
  g.add(hs2);
  const hs3 = snowMound(0.36, 0.13, 0.6, PAL.snow, true);
  hs3.position.set(0.1, 0.8, 0.55);
  g.add(hs3);
  // icicles hanging from gunwale sides
  addIcicleRow(g, -0.62, 0.27, 0.46, 0.62, 0.27, 0.46, 6, { len: 0.26, thick: 0.035 });
  addIcicleRow(g, -0.62, 0.27, -0.46, 0.62, 0.27, -0.46, 6, { len: 0.22, thick: 0.035 });
  // wood stake + rope tying boat
  const stake = cyl(0.07, 0.09, 0.85, woodDark, 6, { pos: [1.25, 0.4, 0.5] });
  outline(stake, 40);
  g.add(stake);
  g.add(snowMound(0.14, 0.08, 0.14, PAL.snow, true).translateX(1.25).translateY(0.86).translateZ(0.5));
  const rope = makeRope(new THREE.Vector3(0.7, 0.35, 0.55), new THREE.Vector3(1.22, 0.55, 0.5), 0.035, 0xd8cfb2, 0.14);
  g.add(rope);
  scene.add(g);
}

export function buildWindsock(scene) {
  const g = new THREE.Group();
  g.position.set(11.25, 0.12, -8.15);
  const steel = toon(0x4a545d);
  g.add(cyl(0.14, 0.2, 0.18, toon(PAL.concreteDark), 8, { pos: [0, 0.09, 0] }));
  g.add(cyl(0.055, 0.085, 4.25, steel, 8, { pos: [0, 2.25, 0] }));
  g.add(snowMound(0.16, 0.09, 0.16, PAL.snow, true).translateY(4.42));
  // windsock segments along +x, drooping slightly
  const sockG = new THREE.Group();
  sockG.position.set(0.05, 4.18, 0);
  const orange = toon(0xf2692d);
  const white = toon(0xf1f3f2);
  const segCount = 5;
  const segs = [];
  let prev = sockG;
  let radius = 0.24;
  for (let i = 0; i < segCount; i++) {
    const len = 0.3;
    const r1 = radius;
    const r2 = radius * 0.82;
    const segG = new THREE.Group();
    const geo = new THREE.CylinderGeometry(r1, r2, len, 10, 1, true);
    geo.rotateZ(-Math.PI / 2);
    geo.translate(len / 2, 0, 0);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? orange : white);
    mesh.material.side = THREE.DoubleSide;
    mesh.castShadow = true;
    segG.add(mesh);
    // opening ring for first
    if (i === 0) segG.add(torus(r1, 0.02, toon(0x333a40), { pos: [0, 0, 0], rot: [0, Math.PI / 2, 0] }));
    const next = new THREE.Group();
    next.position.x = len;
    segG.add(next);
    prev.add(segG);
    segs.push({ segG, next });
    prev = next;
    radius = r2;
  }
  // snow/frost patches on sock
  for (let i = 0; i < 3; i++) {
    const sn = snowMound(0.18, 0.05, 0.14, PAL.snow, true);
    sn.position.set(0.25 + i * 0.28, 0.16, 0.02);
    sockG.add(sn);
  }
  // hanging ropes
  const ropeMat = toon(0xd8cfb2);
  const r1 = makeRope(new THREE.Vector3(0, 4.2, 0), new THREE.Vector3(0.8, 4.02, 0), 0.018, 0xd8cfb2, 0.1);
  g.add(r1);
  g.add(sockG);
  scene.add(g);
  propRefs.windsock = { sockG, segs };
  onUpdate((t) => {
    // rigid pointing +x with violent jitter
    sockG.rotation.z = -0.04 + Math.sin(t * 4.3) * 0.06 + Math.sin(t * 9.1) * 0.025;
    sockG.rotation.y = Math.sin(t * 1.8) * 0.12 + Math.sin(t * 6.7) * 0.03;
    sockG.rotation.x = Math.sin(t * 5.1) * 0.05;
    segs.forEach((s, i) => {
      s.segG.rotation.z = Math.sin(t * 7.3 + i * 0.8) * 0.06 * (0.5 + i * 0.25);
      s.segG.rotation.y = Math.sin(t * 8.1 + i * 1.1) * 0.09 * (0.4 + i * 0.22);
    });
  });
}

export function buildUmbrella(scene) {
  const g = new THREE.Group();
  g.position.set(-3.72, 0.16, 3.18);
  g.rotation.y = 0.4;
  // inverted canopy bowl (lathe)
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const r = 0.12 + u * 0.58;
    const y = 0.62 - Math.pow(u, 1.8) * 0.46;
    pts.push(new THREE.Vector2(r, y));
  }
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8ecf5, transparent: true, opacity: 0.45, roughness: 0.15, metalness: 0,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const lathe = new THREE.LatheGeometry(pts, 18);
  const canopy = new THREE.Mesh(lathe, canopyMat);
  canopy.castShadow = false;
  g.add(canopy);
  // ribs (bent outward)
  const ribMat = toon(0x3a4249);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    // bent rib from center up then out
    const ribPts = [
      new THREE.Vector3(0, 0.62, 0),
      new THREE.Vector3(c * 0.25, 0.28, s * 0.25),
      new THREE.Vector3(c * 0.48, 0.26, s * 0.48),
      new THREE.Vector3(c * 0.7, 0.42, s * 0.7),
    ];
    const curve = new THREE.CatmullRomCurve3(ribPts);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.012, 4, false), ribMat);
    g.add(rib);
  }
  // shaft lying angled into snow
  g.add(cyl(0.018, 0.022, 1.0, ribMat, 5, { pos: [0.3, 0.25, 0.25], rot: [0.7, 0.4, 0.9] }));
  // snow filling canopy
  const snow = snowMound(0.42, 0.18, 0.42, PAL.snow, true);
  snow.position.set(0, 0.48, 0);
  g.add(snow);
  const snow2 = snowMound(0.3, 0.13, 0.3, PAL.snow, true);
  snow2.position.set(0.08, 0.55, -0.05);
  g.add(snow2);
  // icicles along rim
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const len = 0.16 + (i % 3) * 0.08;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.025, len, 5), new THREE.MeshBasicMaterial({ color: 0xc9edf8, transparent: true, opacity: 0.85 }));
    ic.rotation.x = Math.PI;
    ic.position.set(Math.cos(a) * 0.68, 0.16 - len / 2, Math.sin(a) * 0.68);
    g.add(ic);
  }
  // handle crook
  g.add(torus(0.11, 0.022, toon(0x2c3238), { pos: [0.66, 0.2, 0.4], rot: [0.5, 0.3, 0.4], arc: Math.PI }));
  scene.add(g);
  propRefs.umbrella = g;
  const um = { g, base: g.position.clone(), baseRot: g.rotation.y, next: 8, shift: 0, shiftVel: 0 };
  propRefs.umbrellaState = um;
  onUpdate((t, dt) => {
    if (t > um.next) {
      um.next = t + rr(8, 13);
      um.shiftVel = rr(0.25, 0.55) * (rand() > 0.5 ? 1 : -1);
      um.kick = 1;
    }
    um.shiftVel *= Math.pow(0.03, dt);
    um.shift += um.shiftVel * dt;
    um.shift = Math.max(-0.28, Math.min(0.28, um.shift));
    g.position.x = um.base.x + um.shift;
    g.position.z = um.base.z + Math.sin(t * 1.7) * 0.025 + um.shift * 0.4;
    g.rotation.z = Math.sin(t * 1.9) * 0.03 + um.shift * 0.25;
    g.rotation.y = um.baseRot + um.shift * 0.6;
    if (um.kick) {
      um.kick = Math.max(0, um.kick - dt * 1.4);
      g.rotation.x = Math.sin(t * 21) * 0.05 * um.kick;
    } else g.rotation.x = 0;
  });
  return g;
}

function makeGull() {
  const g = new THREE.Group();
  const white = toon(0xf2f5f7);
  const grey = toon(0xaab6bf);
  const body = sph(0.23, white, { pos: [0, 0.2, 0], scale: [1.25, 0.9, 0.82] });
  g.add(body);
  const tail = box(0.24, 0.055, 0.17, grey, { pos: [-0.29, 0.2, 0], rot: [0, 0, -0.15] });
  g.add(tail);
  const head = sph(0.105, white, { pos: [0.25, 0.36, 0] });
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), toon(0xe8a03a));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.37, 0.34, 0);
  g.add(beak);
  for (const sz of [-0.06, 0.06]) {
    g.add(sph(0.016, basic(0x14181c), { pos: [0.3, 0.4, sz], cast: false }));
  }
  // wings as pivot groups
  const wingL = new THREE.Group();
  wingL.position.set(0, 0.3, 0.13);
  const wl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 5), grey);
  wl.scale.set(0.34, 0.07, 0.5);
  wl.position.set(-0.04, 0, 0.18);
  wl.castShadow = true;
  wingL.add(wl);
  const wingR = new THREE.Group();
  wingR.position.set(0, 0.3, -0.13);
  const wr = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 5), grey);
  wr.scale.set(0.34, 0.07, 0.5);
  wr.position.set(-0.04, 0, -0.18);
  wr.castShadow = true;
  wingR.add(wr);
  g.add(wingL, wingR);
  // feet
  for (const sz of [-0.08, 0.08]) {
    g.add(cyl(0.015, 0.015, 0.12, toon(0xd98a3a), 4, { pos: [0.02, 0.04, sz] }));
  }
  return { g, wingL, wingR, head, body };
}

export function buildGulls(scene) {
  // two huddled + one attempting flight
  const data = [
    { pos: [-7.3, 2.44, -3.25], ry: 1.9, puffed: 0.72 },
    { pos: [-4.9, 0.72, 11.55], ry: 0.7, puffed: 0.68 },
    { pos: [-5.5, 0.28, -0.3], ry: 1.2, puffed: 0.62, flyer: true },
  ];
  const gulls = [];
  data.forEach((d, i) => {
    const gull = makeGull();
    gull.g.position.set(...d.pos);
    gull.g.rotation.y = d.ry;
    gull.g.scale.setScalar(d.puffed);
    scene.add(gull.g);
    gulls.push({ ...gull, ...d, phase: rand() * 6, base: new THREE.Vector3(...d.pos) });
  });
  propRefs.gulls = gulls;
  propRefs.gullFlyer = gulls[2];
  onUpdate((t) => {
    // gentle puff/shiver for huddled gulls
    for (let i = 0; i < 2; i++) {
      const gl = gulls[i];
      gl.g.scale.setScalar(gl.puffed);
      gl.g.scale.y = gl.puffed * (1 + Math.sin(t * 0.8 + gl.phase) * 0.03);
      gl.head.rotation.y = Math.sin(t * 0.6 + gl.phase) * 0.35;
      gl.head.position.y = 0.36 + Math.sin(t * 1.2 + gl.phase) * 0.012;
      // occasional wing stretch
      const stretch = Math.max(0, Math.sin(t * 0.45 + gl.phase * 2)) > 0.96 ? 1 : 0;
      gl.wingL.rotation.x = 1.02 + stretch * 0.5 + Math.sin(t * 1.1 + gl.phase) * 0.04;
      gl.wingR.rotation.x = -1.02 - stretch * 0.5 - Math.sin(t * 1.1 + gl.phase) * 0.04;
    }
    // flyer: cycle rest -> struggle flight -> return -> shake
    const gl = gulls[2];
    const cyc = (t + 2.0) % 14;
    if (cyc < 0.8) {
      // shake snow off
      gl.g.position.copy(gl.base);
      gl.g.position.y += Math.abs(Math.sin(cyc * 22)) * 0.06;
      gl.g.rotation.z = Math.sin(cyc * 30) * 0.12;
      gl.g.rotation.y = gl.ry;
      gl.wingL.rotation.x = 0.92 + Math.sin(cyc * 26) * 0.5;
      gl.wingR.rotation.x = -0.92 - Math.sin(cyc * 26) * 0.5;
    } else if (cyc > 4.5 && cyc < 9.0) {
      // struggling flight against wind, nearly hovering
      const u = (cyc - 4.5) / 4.5;
      const env = Math.sin(u * Math.PI);
      gl.g.position.x = gl.base.x - 0.15 + Math.sin(t * 2.3) * 0.14 + u * 0.45 * env;
      gl.g.position.y = gl.base.y + env * 1.55 + Math.sin(t * 5.2) * 0.08 * env;
      gl.g.position.z = gl.base.z - 0.2 + Math.cos(t * 1.9) * 0.12;
      const flap = Math.sin(t * 22) * 0.8;
      gl.wingL.rotation.x = -0.15 + flap;
      gl.wingR.rotation.x = 0.15 - flap;
      gl.g.rotation.y = gl.ry + Math.sin(t * 3.4) * 0.25 * env;
      gl.g.rotation.x = 0.25 * env + Math.sin(t * 7) * 0.05;
      gl.g.rotation.z = Math.sin(t * 5.1) * 0.08;
      // snow shake from wings handled in fx? small visual via puffs
    } else {
      gl.g.position.copy(gl.base);
      gl.g.position.y += Math.sin(t * 1.4) * 0.01;
      gl.g.rotation.set(0, gl.ry + Math.sin(t * 0.5) * 0.15, 0);
      gl.wingL.rotation.x = 1.02 + Math.sin(t * 1.2) * 0.03;
      gl.wingR.rotation.x = -1.02 - Math.sin(t * 1.2) * 0.03;
    }
  });
  return gulls;
}

export function buildProps(scene) {
  buildBollards(scene);
  buildLampsAndWires(scene);
  buildCrates(scene);
  buildNetRack(scene);
  buildWinchAndCrane(scene);
  buildLongNetAndBucket(scene);
  buildSlipwayAndBoat(scene);
  buildWindsock(scene);
  buildUmbrella(scene);
  buildGulls(scene);
}
