import * as THREE from 'three';
import {
  PAL, toon, basic, box, cyl, sph, torus, outline, snowMound, snowSlab,
  canvasTex, addIcicleRow, onUpdate, rand, rr, makeGlow
} from './util.js';
import { WATER_Y } from './base.js';

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xaad2e0, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.0,
  side: THREE.DoubleSide, depthWrite: false,
});

function radarTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#062019'; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    // rings
    ctx.strokeStyle = 'rgba(80,230,170,0.35)';
    for (let r = 30; r < 130; r += 30) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
    // snow cloud echoes
    for (let i = 0; i < 26; i++) {
      const a = rand() * 6.3, r = 15 + rand() * 100;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const rad = 6 + rand() * 22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(120,255,190,${0.35 + rand() * 0.45})`);
      g.addColorStop(1, 'rgba(120,255,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // sweep gradient
    const sg = ctx.createConicGradient(0.8, cx, cy);
    sg.addColorStop(0, 'rgba(140,255,200,0.35)');
    sg.addColorStop(0.12, 'rgba(140,255,200,0)');
    sg.addColorStop(1, 'rgba(140,255,200,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9effd0'; ctx.font = 'bold 14px monospace'; ctx.fillText('SNOW ECHO', 12, h - 12);
  });
}

function fishFinderTexture() {
  return canvasTex(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#062b3a'; ctx.fillRect(0, 0, w, h);
    for (let y = 20; y < h; y += 24) {
      ctx.strokeStyle = 'rgba(90,210,240,0.25)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      ctx.fillStyle = 'rgba(160,235,255,0.5)'; ctx.font = '10px monospace'; ctx.fillText((y) + 'm', 4, y - 3);
    }
    // fish arcs
    for (let i = 0; i < 7; i++) {
      const x = 24 + rand() * 80, y = 40 + rand() * 120;
      ctx.strokeStyle = i % 2 ? '#ffd36a' : '#7ff0d0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 8 + rand() * 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    ctx.fillStyle = '#7fe8ff'; ctx.fillRect(0, 0, w, 3);
  });
}

function chartTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9d2b8'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(70,96,108,0.45)'; ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(i * 16, 0); ctx.lineTo(i * 16, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * 16); ctx.lineTo(w, i * 16); ctx.stroke(); }
    // coastline
    ctx.fillStyle = '#c8bd9c';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, 40);
    ctx.bezierCurveTo(190, 80, 140, 50, 110, 100);
    ctx.bezierCurveTo(80, 150, 30, 130, 0, 170);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4d6e7c'; ctx.lineWidth = 2; ctx.stroke();
    // depth soundings
    ctx.fillStyle = '#385a66'; ctx.font = '11px monospace';
    for (let i = 0; i < 14; i++) ctx.fillText(String(5 + Math.floor(rand() * 45)), 100 + rand() * 140, 110 + rand() * 130);
    // title
    ctx.fillStyle = '#4a3f31'; ctx.font = 'bold 16px sans-serif'; ctx.fillText('海図・潮汐表', 12, 24);
    ctx.fillStyle = 'rgba(220,235,240,0.75)'; ctx.fillRect(0, 196, w, 60);
    ctx.strokeStyle = '#5f7380'; ctx.strokeRect(0.5, 196.5, w - 1, 59);
    ctx.fillStyle = '#334a56'; ctx.font = '11px monospace';
    ['潮 満潮 06:12 干潮 12:40', '風 北西 18m/s 波 3.5m', '視界 200m 大雪警報'].forEach((s, i) => ctx.fillText(s, 10, 216 + i * 15));
  });
}

function photoTexture() {
  return canvasTex(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#8fb7c9'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2e5a6c'; ctx.fillRect(0, 58, w, 38);
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath(); ctx.moveTo(38, 62); ctx.lineTo(90, 62); ctx.lineTo(80, 48); ctx.lineTo(48, 48); ctx.closePath(); ctx.fill();
    ctx.fillRect(56, 34, 18, 14);
    ctx.fillStyle = '#d9c08a'; ctx.beginPath(); ctx.arc(65, 30, 6, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#f4f8fa'; ctx.lineWidth = 2; ctx.strokeRect(2, 2, w - 4, h - 4);
  });
}

function omamoriTexture() {
  return canvasTex(96, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c33a30'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e8c66a'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#f4dc94'; ctx.font = 'bold 34px "Yu Gothic","Meiryo",sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('安', w / 2, 54); ctx.fillText('全', w / 2, 96);
  });
}

function frostTexture() {
  return canvasTex(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(230,244,252,0.55)');
    g.addColorStop(0.35, 'rgba(215,236,248,0.18)');
    g.addColorStop(1, 'rgba(200,228,244,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // frost crystals at corners
    ctx.strokeStyle = 'rgba(240,250,255,0.7)'; ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const x = rand() < 0.5 ? rand() * 50 : w - rand() * 50;
      const y = rand() * h * 0.55;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rr(-12, 12), y + rr(2, 14)); ctx.stroke();
    }
  });
}

function buildHullGeometry(L, W) {
  const stations = 14;
  const rings = [];
  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const x = -L / 2 + t * L;
    let fac;
    if (t < 0.62) fac = 0.82 + 0.18 * Math.sin((t / 0.62) * Math.PI / 2);
    else {
      const u = (t - 0.62) / 0.38;
      fac = Math.max(0.04, Math.sqrt(Math.max(0, 1 - u * u)) * 0.98);
    }
    const w = (W / 2) * fac;
    const yTop = 0.42;
    const yChine = 0.02 - (t > 0.75 ? (t - 0.75) * 0.4 : 0);
    const yKeel = -0.5 + (t > 0.7 ? (t - 0.7) * 0.55 : 0) + (t < 0.12 ? (0.12 - t) * 1.2 : 0);
    rings.push([
      new THREE.Vector3(x, yTop, -w),
      new THREE.Vector3(x, yChine, -w * 0.86),
      new THREE.Vector3(x, yKeel * 0.65, -w * 0.42),
      new THREE.Vector3(x, yKeel, 0),
      new THREE.Vector3(x, yKeel * 0.65, w * 0.42),
      new THREE.Vector3(x, yChine, w * 0.86),
      new THREE.Vector3(x, yTop, w),
    ]);
  }
  const pos = [];
  const idx = [];
  for (let i = 0; i <= stations; i++) for (const p of rings[i]) pos.push(p.x, p.y, p.z);
  const N = 7;
  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < N - 1; j++) {
      const a = i * N + j, b = a + 1, c = (i + 1) * N + j, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // transom
  for (let j = 1; j < N - 1; j++) idx.push(0, j, j + 1);
  // bow cap
  for (let j = 1; j < N - 1; j++) idx.push(stations * N, stations * N + j + 1, stations * N + j);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeDeckGeometry(L, W) {
  const s = new THREE.Shape();
  const stations = 14;
  const pts = [];
  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const x = -L / 2 + t * L;
    let fac;
    if (t < 0.62) fac = 0.82 + 0.18 * Math.sin((t / 0.62) * Math.PI / 2);
    else { const u = (t - 0.62) / 0.38; fac = Math.max(0.04, Math.sqrt(Math.max(0, 1 - u * u)) * 0.98); }
    pts.push([x, (W / 2) * fac * 0.94]);
  }
  // shape y maps to -z; outline: port side then starboard reversed
  pts.forEach(([x, z], i) => i === 0 ? s.moveTo(x, -z) : s.lineTo(x, -z));
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1]);
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeLifebuoy() {
  const g = new THREE.Group();
  const orange = toon(PAL.orange);
  const white = toon(0xf2f4f5);
  for (let i = 0; i < 4; i++) {
    const mat = i % 2 === 0 ? orange : white;
    const t = torus(0.22, 0.075, mat, { arc: Math.PI / 2, cast: true });
    t.rotation.z = i * Math.PI / 2;
    g.add(t);
  }
  return g;
}

function makeInterior(cabinGroup, opts) {
  // All coordinates relative to cabin local: cabin x [-0.78,0.78], width 1.25, floor y=0, roof y=1.32
  const warmMat = toon(0xe7c48b);
  const wallIn = toon(0xd8b987);
  const woodIn = toon(0x8a5d3a);
  const W = opts.width, L = opts.length;
  const floorY = 0.07;
  // back wall (aft, -x) with shelf, chart pad
  cabinGroup.add(box(0.06, 1.1, W - 0.12, wallIn, { pos: [-L / 2 + 0.05, 0.62, 0], cast: false }));
  // floor
  cabinGroup.add(box(L - 0.1, 0.05, W - 0.1, woodIn, { pos: [0, 0.04, 0], cast: false }));
  // console at front (+x)
  const consoleG = new THREE.Group();
  consoleG.position.set(L / 2 - 0.28, 0.08, 0);
  const desk = box(0.36, 0.58, W - 0.35, toon(0x6c7b85), { pos: [0, 0.29, 0] });
  outline(desk, 40);
  consoleG.add(desk);
  // helm wheel facing aft (-x)
  const helm = new THREE.Group();
  const wheelMat = toon(0x3b2b20);
  helm.add(torus(0.17, 0.028, wheelMat, { pos: [0, 0, 0], rot: [0, Math.PI / 2, 0] }));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const sp = cyl(0.012, 0.012, 0.3, wheelMat, 5, { pos: [0, Math.sin(a) * 0.14, Math.cos(a) * 0.14], rot: [a, 0, 0] });
    helm.add(sp);
  }
  helm.position.set(-0.26, 0.62, -0.18);
  consoleG.add(helm);
  // radar screen facing aft & tilted up
  const radarMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: radarTexture() }));
  radarMesh.rotation.y = Math.PI / 2;
  radarMesh.position.set(0.02, 0.8, 0.25);
  radarMesh.rotation.z = -0.1;
  consoleG.add(radarMesh);
  const radarFrame = box(0.05, 0.4, 0.4, toon(0x1d242a), { pos: [-0.1, 0.8, 0.25], cast: false });
  consoleG.add(radarFrame);
  // fish finder small screen
  const ff = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.26), new THREE.MeshBasicMaterial({ map: fishFinderTexture() }));
  ff.rotation.y = Math.PI / 2;
  ff.position.set(-0.12, 0.68, -0.3);
  consoleG.add(ff);
  cabinGroup.add(consoleG);

  // clipboard with chart on back wall, angled
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ map: chartTexture() }));
  chart.position.set(-L / 2 + 0.1, 0.95, -0.15);
  chart.rotation.y = Math.PI / 2;
  chart.rotation.z = 0.08;
  cabinGroup.add(chart);
  cabinGroup.add(box(0.05, 0.58, 0.58, toon(0x8a6a48), { pos: [-L / 2 + 0.08, 0.95, -0.15], cast: false }));

  // shelf with thermos & enamel cup (slide with motion)
  const shelf = box(0.26, 0.04, W - 0.45, woodIn, { pos: [0.2, 0.86, -W / 2 + 0.22], cast: false });
  cabinGroup.add(shelf);
  const slidingG = new THREE.Group();
  const thermos = cyl(0.05, 0.055, 0.22, toon(0xb8c4cc), 10, { pos: [0, 0.11, 0] });
  slidingG.add(thermos);
  const cap = cyl(0.045, 0.045, 0.05, toon(0xc0392b), 8, { pos: [0, 0.25, 0] });
  slidingG.add(cap);
  const cup = new THREE.Group();
  cup.add(cyl(0.055, 0.045, 0.11, toon(0xe9eef2), 10, { pos: [0, 0.055, 0] }));
  cup.add(torus(0.035, 0.012, toon(0xe9eef2), { pos: [0.06, 0.06, 0], rot: [0, 0, 0] }));
  cup.position.set(0.16, 0, 0.02);
  slidingG.add(cup);
  slidingG.position.set(0.2, 0.88, -W / 2 + 0.25);
  cabinGroup.add(slidingG);
  onUpdate((t) => {
    slidingG.position.z = -W / 2 + 0.25 + Math.sin(t * 1.5 + opts.phase) * 0.035;
    cup.rotation.z = Math.sin(t * 1.7 + opts.phase) * 0.06;
  });

  // hanging raincoat & scarf on hook at back-right
  const hookG = new THREE.Group();
  hookG.position.set(-L / 2 + 0.16, 1.05, W / 2 - 0.25);
  const hook = box(0.06, 0.05, 0.06, toon(0x2a2f36), { pos: [0, 0.12, 0] });
  hookG.add(hook);
  const coatMat = toon(0xc7c22e);
  const coat = new THREE.Group();
  const coatBody = box(0.12, 0.52, 0.32, coatMat, { pos: [0, -0.27, 0] });
  outline(coatBody, 40);
  coat.add(coatBody);
  coat.add(box(0.14, 0.2, 0.42, coatMat, { pos: [0, -0.08, 0] }));
  // hood
  coat.add(snowMound(0.1, 0.13, 0.13, 0xb6af2a, false).translateY(0.05));
  // scarf
  const scarf = box(0.11, 0.46, 0.1, toon(0xa83a32), { pos: [0.06, -0.34, 0.17] });
  coat.add(scarf);
  coat.position.y = -0.06;
  coat.rotation.y = 0.25;
  hookG.add(coat);
  cabinGroup.add(hookG);
  onUpdate((t) => {
    hookG.rotation.z = Math.sin(t * 2.0 + opts.phase) * 0.09;
    hookG.rotation.x = Math.sin(t * 1.4 + opts.phase) * 0.07;
  });

  // omamori charm hanging by windshield post & fish photo taped on window
  const charm = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.16), new THREE.MeshBasicMaterial({ map: omamoriTexture(), side: THREE.DoubleSide }));
  const charmG = new THREE.Group();
  charmG.add(charm);
  const cord = cyl(0.006, 0.006, 0.16, toon(0xd9c15a), 4, { pos: [0, 0.16, 0] });
  charmG.add(cord);
  charmG.position.set(L / 2 - 0.1, 0.95, -0.24);
  cabinGroup.add(charmG);
  onUpdate((t) => { charmG.rotation.z = Math.sin(t * 2.3 + opts.phase + 1) * 0.18; });

  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), new THREE.MeshBasicMaterial({ map: photoTexture() }));
  photo.position.set(-L / 2 + 0.12, 0.72, W / 2 - 0.12);
  photo.rotation.y = Math.PI / 2;
  photo.rotation.z = -0.12;
  cabinGroup.add(photo);

  // warm ceiling lamp
  const lampShade = cyl(0.09, 0.13, 0.1, toon(0xc9a25a), 10, { pos: [0, 1.26, 0] });
  cabinGroup.add(lampShade);
  const bulb = sph(0.06, basic(0xffe6aa), { pos: [0, 1.18, 0], cast: false });
  cabinGroup.add(bulb);
  const glow = makeGlow(0xffc46a, 1.4, 0.75);
  glow.position.set(0, 1.12, 0);
  cabinGroup.add(glow);
  // warm interior light
  const light = new THREE.PointLight(0xffc46a, (opts.lightPower || 5) * 0.55, 3.2, 2);
  light.position.set(0, 1.05, 0);
  cabinGroup.add(light);

  return { slidingG, hookG };
}

function makeCabin(opts) {
  const W = opts.width, L = opts.length, H = 1.32;
  const g = new THREE.Group();
  const white = toon(0xe4ebef);
  const trim = toon(0x8a99a4);
  const floorY = 0.0;
  // interior
  makeInterior(g, opts);
  // lower wall panels: 4 sides from y=0..0.56, leaving glass above up to 1.26
  const lowH = 0.56;
  const t = 0.07;
  const wallMat = toon(0xdfe7ec);
  const sides = [
    [L - 0.04, t, W - 0.04, 0, 0.02 + lowH / 2, 0],
    [L - 0.04, t, W - 0.04, 0, 0.02 + lowH / 2, 0],
  ];
  // front (+x) & back (-x) lower walls
  g.add(box(t, lowH, W, wallMat, { pos: [L / 2 - t / 2, lowH / 2, 0] }));
  g.add(box(t, lowH, W, wallMat, { pos: [-L / 2 + t / 2, lowH / 2, 0] }));
  // side walls (±z)
  g.add(box(L, lowH, t, wallMat, { pos: [0, lowH / 2, W / 2 - t / 2] }));
  g.add(box(L, lowH, t, wallMat, { pos: [0, lowH / 2, -W / 2 + t / 2] }));
  // corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(box(0.09, H, 0.09, white, { pos: [sx * (L / 2 - 0.045), H / 2, sz * (W / 2 - 0.045)] }));
  }
  // window frames top rail
  for (const sz of [-1, 1]) {
    g.add(box(L, 0.07, 0.09, white, { pos: [0, H - 0.04, sz * (W / 2 - 0.045)] }));
    g.add(box(0.06, 0.7, 0.07, white, { pos: [0, 0.56 + 0.35, sz * (W / 2 - 0.045)] })); // centre mullion
  }
  for (const sx of [-1, 1]) {
    g.add(box(0.09, 0.07, W, white, { pos: [sx * (L / 2 - 0.045), H - 0.04, 0] }));
  }
  // roof slab
  const roof = box(L + 0.16, 0.09, W + 0.16, trim, { pos: [0, H + 0.045, 0] });
  outline(roof, 35);
  g.add(roof);
  // roof snow
  const roofSnow = snowSlab(L + 0.1, 0.16, W + 0.1, PAL.snow);
  roofSnow.position.set(0, H + 0.12, 0);
  g.add(roofSnow);
  const roofSnow2 = snowMound((L + 0.04) * 0.5, 0.12, (W + 0.04) * 0.42, PAL.snow, true);
  roofSnow2.position.set(-0.1, H + 0.22, 0.02);
  g.add(roofSnow2);
  // glass panes with frost
  const frostTex = frostTexture();
  const frostMat = new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, opacity: 0.34, depthWrite: false });
  const glassH = H - 0.12 - lowH;
  const gy = lowH + glassH / 2;
  // front & back glass
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, glassH), glassMat);
    pane.rotation.y = sx * Math.PI / 2;
    pane.position.set(sx * (L / 2 - 0.02), gy, 0);
    g.add(pane);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, glassH * 0.45), frostMat);
    fr.rotation.y = sx * Math.PI / 2;
    fr.position.set(sx * (L / 2 - 0.015), lowH + glassH * 0.78, 0);
    g.add(fr);
  }
  // side glass
  for (const sz of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.16, glassH), glassMat);
    pane.position.set(0, gy, sz * (W / 2 - 0.02));
    g.add(pane);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.16, glassH * 0.4), frostMat);
    fr.position.set(0, lowH + glassH * 0.8, sz * (W / 2 - 0.015));
    g.add(fr);
  }
  // snow on window sills outside
  for (const sz of [-1, 1]) {
    const sill = box(L * 0.9, 0.06, 0.11, toon(PAL.snow), { pos: [0, lowH + 0.03, sz * (W / 2 + 0.02)], cast: false });
    g.add(sill);
  }
  // icicles under roof edges
  addIcicleRow(g, -L / 2, H - 0.02, W / 2 + 0.09, L / 2, W / 2 + 0.09, 6, { len: 0.3, thick: 0.04 });
  addIcicleRow(g, L / 2 + 0.09, H - 0.02, -W / 2, L / 2 + 0.09, W / 2, 5, { len: 0.32, thick: 0.04 });
  addIcicleRow(g, -L / 2, H - 0.02, -W / 2 - 0.09, L / 2, -W / 2 - 0.09, 6, { len: 0.28, thick: 0.04 });

  // wiper on front windshield (+x) and side (+z) rotating
  const wiperMat = toon(0x20262c);
  const wiperG = new THREE.Group();
  wiperG.position.set(L / 2 + 0.04, lowH + 0.08, 0.12);
  const arm = box(0.022, 0.36, 0.022, wiperMat, { pos: [0, 0.18, 0] });
  const blade = box(0.026, 0.3, 0.03, wiperMat, { pos: [0.0, 0.27, 0.045] });
  wiperG.add(arm, blade);
  g.add(wiperG);
  onUpdate((t) => {
    wiperG.rotation.z = -0.75 + Math.sin(t * 1.7 + opts.phase) * 0.65;
  });
  // second wiper on side glass (+z)
  const wiperG2 = new THREE.Group();
  wiperG2.position.set(0.1, lowH + 0.06, W / 2 + 0.04);
  wiperG2.add(box(0.34, 0.022, 0.022, wiperMat, { pos: [0, 0.17, 0], rot: [0, 0, Math.PI / 2] }));
  const blade2 = box(0.28, 0.026, 0.03, wiperMat, { pos: [0.02, 0.24, 0.04], rot: [0, 0, Math.PI / 2] });
  wiperG2.add(blade2);
  g.add(wiperG2);
  onUpdate((t) => {
    wiperG2.rotation.x = 0.55 + Math.sin(t * 1.5 + opts.phase + 1.2) * 0.5;
  });
  return g;
}

export function makeBoat(opts) {
  const {
    length = 4.6, width = 1.9, phase = 0, cabin = true,
    cabinScale = 1, hullColor = PAL.boat, stripe = 0x2f5c7e,
    number = 'KF-218', sport = false, canopy = true,
  } = opts;
  const L = length, W = width;
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';

  // hull
  const hullMat = toon(hullColor);
  const hull = new THREE.Mesh(buildHullGeometry(L, W), hullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  outline(hull, 42);
  g.add(hull);
  // colored waterline stripe & bottom paint: thin strips along sides
  const stripeMat = toon(stripe);
  for (const sz of [-1, 1]) {
    const strip = box(L * 0.68, 0.13, 0.04, stripeMat, { pos: [-L * 0.06, 0.18, sz * (W / 2 * 0.9)], cast: false });
    g.add(strip);
    // rust streaks
    for (let i = 0; i < 3; i++) {
      const r = box(0.08, 0.22, 0.03, toon(PAL.rust), { pos: [rr(-L * 0.35, L * 0.2), 0.03, sz * (W / 2 * 0.9)], cast: false });
      g.add(r);
    }
  }
  // deck
  const deck = new THREE.Mesh(makeDeckGeometry(L, W), toon(0x9b7a57));
  deck.position.y = 0.44;
  deck.receiveShadow = true;
  g.add(deck);
  // gunwale rim (tube-like boxes following deck edge approx)
  const rimMat = toon(0xd7dee3);
  for (const sz of [-1, 1]) {
    const rim = box(L * 0.84, 0.09, 0.09, rimMat, { pos: [-0.03, 0.46, sz * W * 0.43] });
    g.add(rim);
  }
  // registration number decals on bow sides
  const numTex = canvasTex(256, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = 'bold 58px sans-serif';
    ctx.fillStyle = 'rgba(36,52,66,0.88)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(number, w / 2, h / 2);
  });
  for (const sz of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.45), new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
    decal.position.set(L * 0.30, 0.14, sz * (W * 0.24));
    if (sz < 0) decal.rotation.y = Math.PI;
    decal.rotation.x = 0.05;
    g.add(decal);
  }

  // ---- cabin ----
  let cabinGroup = null;
  if (cabin) {
    const cW = (sport ? 1.15 : 1.25) * cabinScale;
    const cL = (sport ? 1.85 : 1.5) * cabinScale;
    cabinGroup = makeCabin({
      width: cW, length: cL, phase, lightPower: opts.lightPower || 5,
    });
    cabinGroup.position.set(sport ? -0.2 : -0.55, 0.48, 0);
    if (sport) cabinGroup.scale.set(1, 1, 1);
    outline(cabinGroup, 999); // no-op
    g.add(cabinGroup);
    // mast, radar dome, antenna on cabin roof
    const roofY = 0.48 + 1.32 * 1 + 0.2;
    const mast = cyl(0.035, 0.05, 1.6, toon(0xa9b4bc), 7, { pos: [-0.9, roofY + 0.65, 0] });
    g.add(mast);
    const cros = box(0.9, 0.05, 0.05, toon(0xa9b4bc), { pos: [-0.9, roofY + 1.0, 0] });
    g.add(cros);
    // radar dome
    const dome = sph(0.24, toon(0xdde5ea), { pos: [0.2, roofY + 0.28, 0], scale: [1, 0.85, 1] });
    outline(dome, 50);
    g.add(dome);
    g.add(cyl(0.1, 0.12, 0.14, toon(0x7e8b94), 8, { pos: [0.2, roofY + 0.1, 0] }));
    // antenna whips (sway)
    const antennas = [];
    for (const [ax, h, az] of [[-0.9, 1.1, 0.14], [-0.9, 0.85, -0.14], [0.5, 0.9, 0.12]]) {
      const ag = new THREE.Group();
      ag.position.set(ax, roofY + (ax < 0 ? 1.1 : 0.1), az);
      ag.add(cyl(0.014, 0.02, h, toon(0x333b42), 5, { pos: [0, h / 2, 0] }));
      ag.add(sph(0.035, toon(0xc93b32), { pos: [0, h, 0] }));
      g.add(ag);
      antennas.push({ ag, ph: rand() * 6 });
    }
    onUpdate((t) => {
      for (const a of antennas) {
        a.ag.rotation.z = Math.sin(t * 2.6 + a.ph + phase) * 0.16;
        a.ag.rotation.x = Math.cos(t * 2.1 + a.ph) * 0.1;
      }
    });
    // snow on mast crossbar & dome
    const mastSnow = snowMound(0.2, 0.1, 0.22, PAL.snow, true);
    mastSnow.position.set(-0.9, roofY + 1.08, 0);
    g.add(mastSnow);
    // icicles on mast crossbar
    addIcicleRow(g, -1.25, roofY + 0.98, 0, -0.55, roofY + 0.98, 4, { len: 0.28, thick: 0.035 });

    // warm cabin glow sprite outside windows
    const cg = makeGlow(0xffc56b, 2.0, 0.4);
    cg.position.set(cabinGroup.position.x, 1.35, 0);
    g.add(cg);
  }

  // ---- canopy frame over aft deck ----
  const aftX = -L * 0.25;
  if (canopy) {
    const frameMat = toon(0x7d8a93);
    const posts = [[-L * 0.44, -W * 0.36], [-L * 0.44, W * 0.36], [-L * 0.16, -W * 0.38], [-L * 0.16, W * 0.38]];
    for (const [px, pz] of posts) {
      g.add(cyl(0.028, 0.032, 1.15, frameMat, 6, { pos: [px, 1.0, pz] }));
      g.add(snowMound(0.09, 0.06, 0.09, PAL.snow, true).translateX(px).translateY(1.58).translateZ(pz));
    }
    // frame top bars
    g.add(box(L * 0.3, 0.05, 0.05, frameMat, { pos: [-L * 0.30, 1.55, -W * 0.37] }));
    g.add(box(L * 0.3, 0.05, 0.05, frameMat, { pos: [-L * 0.30, 1.55, W * 0.37] }));
    g.add(box(0.05, 0.05, W * 0.74, frameMat, { pos: [-L * 0.44, 1.55, 0] }));
    g.add(box(0.05, 0.05, W * 0.74, frameMat, { pos: [-L * 0.16, 1.55, 0] }));
    // snow on canopy bars
    const cs = snowMound(L * 0.16, 0.08, W * 0.4, PAL.snow, true);
    cs.position.set(-L * 0.30, 1.62, 0);
    g.add(cs);
    // icicles under aft bar
    addIcicleRow(g, -L * 0.44, 1.5, -W * 0.36, -L * 0.44, W * 0.36, 5, { len: 0.32, thick: 0.035 });
  }

  // ---- deck cargo: tarp bundle, crates, net ----
  // blue tarp bundle with snow and ropes
  if (opts.tarp !== false) {
    const tarpG = new THREE.Group();
    tarpG.position.set(-L * 0.31, 0.62, 0);
    const base = box(0.95, 0.42, W * 0.52, toon(PAL.tarpBlue), { pos: [0, 0.21, 0] });
    outline(base, 40);
    tarpG.add(base);
    const sag = snowMound(0.48, 0.13, W * 0.27, PAL.snow, true);
    sag.position.set(0, 0.42, 0);
    tarpG.add(sag);
    // sag depression middle (darker blue) - small mound under snow
    const dent = snowMound(0.2, 0.07, W * 0.13, PAL.snowShade, false);
    dent.position.set(0, 0.46, 0);
    tarpG.add(dent);
    // ropes over tarp
    for (const rx of [-0.28, 0, 0.28]) {
      tarpG.add(box(0.035, 0.47, W * 0.56, toon(0xd9d2b8), { pos: [rx, 0.23, 0], cast: false }));
    }
    g.add(tarpG);
  }
  // stacked fish crates & net pile near stern
  const crateMatW = toon(0xe6ebee);
  const crateMatB = toon(0x2f669d);
  if (opts.crates !== false) {
    for (let i = 0; i < 3; i++) {
      const cw = 0.45 + (i % 2) * 0.1;
      const crate = box(cw, 0.26, 0.36, i === 1 ? crateMatB : crateMatW, {
        pos: [-L * 0.14 + (i % 2) * 0.12, 0.6 + i * 0.26, (i - 1) * W * 0.2],
      });
      outline(crate, 35);
      g.add(crate);
      const sn = snowMound(cw * 0.45, 0.08, 0.16, PAL.snow, true);
      sn.position.set(crate.position.x, crate.position.y + 0.17, crate.position.z);
      g.add(sn);
    }
  }

  // bow railings with snow
  const railMat = toon(0xc8d2d9);
  const railPts = [];
  for (let i = 0; i < 5; i++) {
    const t = 0.55 + i * 0.09;
    const x = -L / 2 + t * L;
    const z = W / 2 * (0.3 + (1 - t) * 0.5) * 0.82;
    railPts.push([x, z]);
  }
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = 0.56 + i * 0.1;
      const x = -L / 2 + t * L;
      const z = sz * W / 2 * (0.82 - (t - 0.6) * 0.9) * 0.72;
      g.add(cyl(0.018, 0.022, 0.46, railMat, 5, { pos: [x, 0.68, z] }));
      g.add(snowMound(0.06, 0.04, 0.06, PAL.snow, true).translateX(x).translateY(0.93).translateZ(z));
    }
    // top rail
    const rail = cyl(0.022, 0.022, L * 0.34, railMat, 5, {
      pos: [L * 0.16, 0.9, sz * W * 0.14],
      rot: [0, 0, Math.PI / 2 - 0.18],
    });
    g.add(rail);
    // snow line on rail
    const railSnow = snowMound(L * 0.16, 0.035, 0.05, PAL.snow, false);
    railSnow.position.set(L * 0.16, 0.94, sz * W * 0.14);
    railSnow.rotation.z = 0.12;
    g.add(railSnow);
  }

  // lifebuoy on cabin side or rail (orange/white)
  const buoy = makeLifebuoy();
  buoy.position.set(cabin ? -0.5 : 0.2, 1.15, W / 2 + 0.05);
  buoy.rotation.y = 0.05;
  g.add(buoy);
  const buoy2 = makeLifebuoy();
  buoy2.position.set(cabin ? -1.0 : -0.4, 0.9, -W / 2 - 0.06);
  g.add(buoy2);

  // fenders (old tires) along quay side; opts.fenderSide = -1 or +1 in local z
  const fenderSide = opts.fenderSide || -1;
  const fenders = [];
  for (let i = 0; i < 3; i++) {
    const fg = new THREE.Group();
    const fx = -L * 0.28 + i * L * 0.26;
    fg.position.set(fx, 0.1, fenderSide * (W / 2 + 0.08));
    const tire = torus(0.2, 0.085, toon(0x1d2024), { rot: [0, Math.PI / 2, 0] });
    outline(tire, 55);
    fg.add(tire);
    fg.add(cyl(0.02, 0.02, 0.32, toon(0xb8b09a), 5, { pos: [0, 0.28, 0] }));
    g.add(fg);
    fenders.push({ fg, ph: rand() * 6 });
  }

  // bow deck gear: fish crate, rope coil, anchor
  const bowCrate = box(0.42, 0.24, 0.34, toon(0xe6ecef), { pos: [L * 0.23, 0.62, W * 0.16] });
  outline(bowCrate, 35);
  g.add(bowCrate);
  const bowCrateSnow = snowMound(0.26, 0.07, 0.2, PAL.snow, true);
  bowCrateSnow.position.set(L * 0.23, 0.77, W * 0.16);
  g.add(bowCrateSnow);
  const coil = torus(0.16, 0.05, toon(0xcfc5a8), { pos: [L * 0.3, 0.55, -W * 0.12], rot: [Math.PI / 2, 0, 0] });
  g.add(coil);
  const coil2 = torus(0.12, 0.045, toon(0xc4b998), { pos: [L * 0.3, 0.6, -W * 0.12], rot: [Math.PI / 2, 0, 0] });
  g.add(coil2);
  const bowWinch = box(0.22, 0.16, 0.26, toon(0x6f7b84), { pos: [L * 0.36, 0.58, 0] });
  outline(bowWinch, 40);
  g.add(bowWinch);
  // small warm deck lantern
  const lantern = cyl(0.045, 0.045, 0.12, basic(0xffd98a), 8, { pos: [L * 0.15, 0.62, 0], cast: false });
  g.add(lantern);

  // icicles along gunwale
  addIcicleRow(g, -L * 0.4, 0.38, W * 0.43, 0.0, W * 0.43, 4, { len: 0.24, thick: 0.03 });
  addIcicleRow(g, -L * 0.4, 0.38, -W * 0.43, 0.0, -W * 0.43, 4, { len: 0.24, thick: 0.03 });

  return { g, fenders, cabinGroup, L, W, phase };
}

export function buildBoats(scene) {
  const boats = [];
  const specs = [
    {
      name: 'A', x: 4.1, z: -5.15, rotY: 0, length: 4.7, width: 1.95,
      number: 'KF-218', stripe: 0x2a587a, phase: 0.3, lightPower: 6,
      bollards: [[1.7, -7.32], [6.4, -7.32]],
    },
    {
      name: 'B', x: 9.3, z: -5.05, rotY: Math.PI, length: 4.5, width: 1.85,
      number: 'KF-106', stripe: 0x3a6b52, phase: 2.1, sport: true, lightPower: 5,
      bollards: [[7.7, -7.32], [11.7, -7.32]],
    },
    {
      name: 'C', x: -1.85, z: 0.1, rotY: Math.PI / 2, length: 4.4, width: 1.85,
      number: 'KF-342', stripe: 0x8a3e2f, phase: 4.2, lightPower: 5,
      bollards: [[-3.32, -1.6], [-3.32, 1.9]],
    },
    {
      name: 'D', x: -1.85, z: 9.5, rotY: Math.PI / 2, length: 3.6, width: 1.6,
      number: 'KF-071', stripe: 0x2a587a, phase: 5.5, cabinScale: 0.86, lightPower: 4,
      bollards: [[-3.32, 7.9], [-3.32, 11.2]],
    },
  ];

  for (const s of specs) {
    const boat = makeBoat(s);
    boat.g.position.set(s.x, WATER_Y + 0.28, s.z);
    boat.g.rotation.y = s.rotY;
    scene.add(boat.g);
    const baseY = WATER_Y + 0.28;

    // mooring lines (lines updated each frame)
    const lines = [];
    const lineMat = new THREE.LineBasicMaterial({ color: 0xd6cdb6 });
    const beadMat = toon(PAL.snow);
    const beadGeo = new THREE.SphereGeometry(0.038, 6, 4);
    const ropeAnchorPts = [
      new THREE.Vector3(s.length * 0.4, 0.55, 0),
      new THREE.Vector3(-s.length * 0.4, 0.55, 0),
    ];
    for (let i = 0; i < 2; i++) {
      const [bx, bz] = s.bollards[i];
      const geo = new THREE.BufferGeometry();
      const pts = new Float32Array(10 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const line = new THREE.Line(geo, lineMat);
      scene.add(line);
      const beads = [];
      for (let b = 0; b < 3; b++) {
        const bead = new THREE.Mesh(beadGeo, beadMat);
        bead.castShadow = false;
        scene.add(bead);
        beads.push({ mesh: bead, u: (b + 1) / 4 });
      }
      lines.push({ line, geo, local: ropeAnchorPts[i], bollard: new THREE.Vector3(bx, 0.86, bz), beads });
    }
    // rope coil on deck? skip

    const rollPh = rand() * 6;
    onUpdate((t) => {
      // bob & tilt
      const heave = Math.sin(t * 1.05 + s.phase) * 0.1 + Math.sin(t * 2.25 + s.phase * 1.7) * 0.035;
      boat.g.position.y = baseY + heave;
      boat.g.rotation.x = Math.sin(t * 0.95 + s.phase + 0.6) * 0.07;
      boat.g.rotation.z = Math.sin(t * 0.8 + s.phase) * 0.045;
      boat.g.rotation.y = s.rotY + Math.sin(t * 0.5 + s.phase) * 0.03;
      boat.g.updateMatrixWorld(true);

      // fenders bump/swing
      for (const f of boat.fenders) {
        const bump = Math.max(0, Math.sin(t * 1.05 + s.phase + f.ph)) * 0.09;
        f.fg.position.z = (s.fenderSide || -1) * (s.width / 2 + 0.08) + (s.fenderSide || -1) * bump * 0.4;
        f.fg.rotation.x = Math.sin(t * 1.4 + f.ph) * 0.18;
      }

      // update mooring lines
      const tmp = new THREE.Vector3();
      for (const ln of lines) {
        tmp.copy(ln.local).applyEuler(boat.g.rotation).add(boat.g.position);
        const a = tmp;
        const b = ln.bollard;
        const arr = ln.geo.attributes.position.array;
        const tension = 0.5 + 0.5 * Math.sin(t * 1.05 + s.phase);
        const sag = 0.16 + 0.34 * (1 - tension);
        for (let k = 0; k < 10; k++) {
          const u = k / 9;
          const x = a.x + (b.x - a.x) * u;
          const y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag;
          const z = a.z + (b.z - a.z) * u;
          arr[k * 3] = x; arr[k * 3 + 1] = y; arr[k * 3 + 2] = z;
        }
        ln.geo.attributes.position.needsUpdate = true;
        for (const bd of ln.beads) {
          const u = bd.u;
          bd.mesh.position.set(
            a.x + (b.x - a.x) * u,
            a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag + 0.03,
            a.z + (b.z - a.z) * u
          );
        }
      }
    });
    boats.push(boat);
  }
  return boats;
}
