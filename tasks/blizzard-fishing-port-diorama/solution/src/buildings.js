import * as THREE from 'three';
import {
  PAL, toon, basic, box, cyl, sph, torus, outline, snowMound, snowSlab,
  canvasTex, addIcicleRow, onUpdate, rand, rr, makeGlow
} from './util.js';

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xaad2e0, transparent: true, opacity: 0.18, roughness: 0.08,
  side: THREE.DoubleSide, depthWrite: false,
});

function corrugatedTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5e6c78'; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = 'rgba(28,38,48,0.35)'; ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = 'rgba(190,205,216,0.14)'; ctx.fillRect(x + 9, 0, 3, h);
    }
    // rust patches
    for (let i = 0; i < 24; i++) {
      const x = rand() * w, y = rand() * h, r = 6 + rand() * 22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(138,82,48,${0.25 + rand() * 0.35})`);
      g.addColorStop(1, 'rgba(138,82,48,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, { repeat: [2, 1] });
}

function chalkboardTexture() {
  return canvasTex(768, 384, (ctx, w, h) => {
    ctx.fillStyle = '#1f2b27'; ctx.fillRect(0, 0, w, h);
    // chalk dust smudges
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(220,230,225,${0.015 + rand() * 0.03})`;
      ctx.beginPath(); ctx.ellipse(rand() * w, rand() * h, 30 + rand() * 80, 10 + rand() * 30, rand() * 3, 0, 6.3); ctx.fill();
    }
    ctx.strokeStyle = '#6b4a32'; ctx.lineWidth = 16; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = 'rgba(240,244,235,0.92)';
    ctx.font = 'bold 34px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('本日の競り価格', 44, 64);
    ctx.font = '26px "Yu Gothic","Meiryo",sans-serif';
    const rows = [
      ['スケトウダラ', '¥1,280 / kg'],
      ['ホッケ', '¥860 / kg'],
      ['カレイ', '¥1,050 / kg'],
      ['タラバガニ', '¥4,200 / kg'],
    ];
    rows.forEach(([a, b], i) => {
      const y = 112 + i * 38;
      ctx.fillText(a, 54, y);
      ctx.fillText(b, 360, y);
      ctx.strokeStyle = 'rgba(240,244,235,0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(44, y + 12); ctx.lineTo(520, y + 12); ctx.stroke();
    });
    // big notice
    ctx.fillStyle = '#ffb3a6';
    ctx.font = 'bold 58px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('本日の競りは中止', 44, 310);
    // chalk underline
    ctx.strokeStyle = '#ffb3a6'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(46, 332); ctx.lineTo(540, 326); ctx.stroke();
    // small note
    ctx.fillStyle = 'rgba(240,244,235,0.75)'; ctx.font = '22px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('大雪警報・出航禁止', 560, 318);
  });
}

function timetableTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ded4b8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3b4b5c'; ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = '#f2ead6'; ctx.font = 'bold 42px "Yu Gothic","Meiryo",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('離島連絡船 時刻表', w / 2, 54);
    ctx.textAlign = 'left';
    ctx.font = '24px "Yu Gothic","Meiryo",sans-serif';
    const ports = ['本港発 → 青島', '本港発 → 鷗崎', '本港発 → 灯台前', '鷗崎発 → 本港'];
    ctx.fillStyle = '#394553';
    ports.forEach((p, i) => {
      const y = 124 + i * 86;
      ctx.font = 'bold 26px "Yu Gothic","Meiryo",sans-serif';
      ctx.fillText(p, 26, y);
      ctx.font = '22px monospace';
      ctx.fillText('08:20  11:40  15:10  17:50', 34, y + 34);
      ctx.strokeStyle = 'rgba(80,72,56,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, y + 50); ctx.lineTo(w - 20, y + 50); ctx.stroke();
    });
    // stains
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = `rgba(120,104,80,${0.06 + rand() * 0.08})`;
      ctx.beginPath(); ctx.arc(rand() * w, rand() * h, 10 + rand() * 40, 0, 6.3); ctx.fill();
    }
  });
}

function cancelNoteTexture() {
  return canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f3efe4'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(60,60,60,0.25)'; ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#b52c26';
    ctx.font = 'bold 46px "Yu Gothic","Meiryo",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('全便欠航', w / 2, h / 2 - 4);
    // wet edges
    ctx.fillStyle = 'rgba(110,120,130,0.14)';
    ctx.fillRect(0, h - 22, w, 22);
  });
}

function fingerFogTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, h * 0.35, 0, h);
    g.addColorStop(0, 'rgba(232,244,252,0)');
    g.addColorStop(0.22, 'rgba(232,244,252,0.4)');
    g.addColorStop(0.55, 'rgba(240,248,254,0.68)');
    g.addColorStop(1, 'rgba(248,252,255,0.85)');
    ctx.fillStyle = g; ctx.fillRect(0, h * 0.35, w, h * 0.65);
    // droplets
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(200,228,244,${0.15 + rand() * 0.3})`;
      ctx.beginPath(); ctx.arc(rand() * w, h * 0.45 + rand() * h * 0.5, 2 + rand() * 5, 0, 6.3); ctx.fill();
    }
    // finger-drawn smiley & snowflake cleared out
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    // smiley at lower-left-ish
    const cx = 190, cy = 330, r = 58;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - 20, cy - 16, 7, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 20, cy - 16, 7, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + 4, 32, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // snowflake at lower-right
    const sx = 380, sy = 360;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * 46, sy + Math.sin(a) * 46); ctx.stroke();
      const bx = sx + Math.cos(a) * 28, by = sy + Math.sin(a) * 28;
      for (const s of [-1, 1]) {
        const a2 = a + s * 0.7;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a2) * 16, by + Math.sin(a2) * 16); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  });
}

function makeBoxStack(parent, x, y, z, colors, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  let yy = 0;
  for (let layer = 0; layer < 3; layer++) {
    const n = layer === 2 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const cw = 0.55, ch = 0.3, cd = 0.38;
      const col = colors[(layer + i) % colors.length];
      const b = box(cw, ch, cd, toon(col), { pos: [(i - (n - 1) / 2) * (cw + 0.04), yy + ch / 2, (layer % 2 ? 0.1 : -0.05)] });
      outline(b, 35);
      g.add(b);
      const sn = snowMound(cw * 0.46, 0.08, cd * 0.5, PAL.snow, true);
      sn.position.set(b.position.x, yy + ch + 0.05, b.position.z);
      g.add(sn);
    }
    yy += 0.3;
  }
  parent.add(g);
  return g;
}

function buildWarehouse(scene) {
  const g = new THREE.Group();
  const X = -9.7, Z = -2.3;
  const wX = 4.2, dZ = 4.0, H = 2.85;
  const x0 = X - wX / 2, x1 = X + wX / 2;
  const z0 = Z - dZ / 2, z1 = Z + dZ / 2;
  const floorY = 0.16;
  const wallMat = new THREE.MeshToonMaterial({ map: corrugatedTexture(), color: 0xdfe6ec });
  const wallDark = toon(0x4d5761);
  const woodMat = toon(0x5f4d3c);

  // floor
  const floor = box(wX, 0.16, dZ, toon(0x6a6f72), { pos: [X, 0.08, Z], cast: false });
  scene.add(floor);
  // walls (exterior shell)
  const back = box(0.16, H, dZ, wallMat, { pos: [x0 + 0.08, H / 2, Z] });
  const sideZ0 = box(wX, H, 0.16, wallMat, { pos: [X, H / 2, z0 + 0.08] });
  const sideZ1 = box(wX, H, 0.16, wallMat, { pos: [X, H / 2, z1 - 0.08] });
  // front +x wall with shutter opening z from -3.55..-0.95, height 2.1
  const openZ0 = Z - 1.35, openZ1 = Z + 1.6, openTop = 2.24;
  const frontL = box(0.16, H, (openZ0 - z0) - 0.16, wallMat, { pos: [x1 - 0.08, H / 2, (z0 + 0.16 + openZ0) / 2] });
  const frontR = box(0.16, H, (z1 - 0.16 - openZ1), wallMat, { pos: [x1 - 0.08, H / 2, (openZ1 + z1 - 0.16) / 2] });
  const frontTop = box(0.16, H - openTop, openZ1 - openZ0, wallMat, { pos: [x1 - 0.08, openTop + (H - openTop) / 2, Z] });
  [back, sideZ0, sideZ1, frontL, frontR, frontTop].forEach(m => { outline(m, 35); scene.add(m); });
  // concrete base trim
  scene.add(box(wX + 0.08, 0.4, dZ + 0.08, toon(PAL.concreteDark), { pos: [X, 0.2, Z], cast: false }));

  // roof: slightly sloped slab + snow
  const roof = box(wX + 0.5, 0.16, dZ + 0.5, toon(0x4c5660), { pos: [X, H + 0.08, Z], rot: [0, 0, -0.035] });
  outline(roof, 35);
  scene.add(roof);
  const roofSnow = snowSlab(wX + 0.42, 0.32, dZ + 0.42, PAL.snow);
  roofSnow.position.set(X, H + 0.2, Z);
  scene.add(roofSnow);
  const roofSnow2 = snowMound((wX + 0.2) * 0.45, 0.18, (dZ + 0.1) * 0.4, PAL.snow, true);
  roofSnow2.position.set(X - 0.7, H + 0.4, Z + 0.2);
  scene.add(roofSnow2);
  const roofSnow3 = snowMound((wX + 0.1) * 0.4, 0.16, (dZ + 0.1) * 0.35, PAL.snow, true);
  roofSnow3.position.set(X + 0.7, H + 0.4, Z - 0.5);
  scene.add(roofSnow3);
  // icicles on eaves (+x and +z)
  addIcicleRow(scene, x1 + 0.26, H + 0.02, z0 - 0.2, x1 + 0.26, z1 + 0.2, 12, { len: 0.62, thick: 0.065 });
  addIcicleRow(scene, x0 - 0.22, H + 0.02, z1 + 0.26, x1 + 0.24, z1 + 0.26, 12, { len: 0.58, thick: 0.06 });
  // drainpipe with ice plug at corner
  const pipe = cyl(0.08, 0.08, 2.7, toon(0x444f58), 8, { pos: [x1 + 0.12, 1.45, z1 + 0.12] });
  scene.add(pipe);
  const icePlug = cyl(0.16, 0.2, 0.55, new THREE.MeshToonMaterial({ color: 0xb6e4f2, transparent: true, opacity: 0.8 }), 7, { pos: [x1 + 0.12, 0.35, z1 + 0.12] });
  scene.add(icePlug);
  addIcicleRow(scene, x1 + 0.04, 0.1, z1 + 0.12, x1 + 0.2, z1 + 0.12, 2, { len: 0.3, thick: 0.035 });

  // roller shutter (half-raised) at x=x1-0.02, slats from y=1.45..2.12
  const slatMat = toon(0x9aa6b0);
  for (let i = 0; i < 3; i++) {
    const slat = box(0.09, 0.13, openZ1 - openZ0 - 0.08, slatMat, { pos: [x1 - 0.05, 1.83 + i * 0.135, Z] });
    outline(slat, 40);
    scene.add(slat);
  }
  const shutterBox = box(0.26, 0.26, openZ1 - openZ0 + 0.2, toon(0x7c8892), { pos: [x1 - 0.02, openTop + 0.05, Z] });
  scene.add(shutterBox);
  // shutter side rails
  scene.add(box(0.12, openTop + 0.1, 0.1, toon(0x5e6a74), { pos: [x1 - 0.02, openTop / 2 + 0.08, openZ0 - 0.02] }));
  scene.add(box(0.12, openTop + 0.1, 0.1, toon(0x5e6a74), { pos: [x1 - 0.02, openTop / 2 + 0.08, openZ1 + 0.02] }));
  // snow at threshold + inside drift
  const threshSnow = snowMound(0.75, 0.11, 2.5, PAL.snow, true);
  threshSnow.position.set(x1 - 0.22, 0.19, Z);
  scene.add(threshSnow);
  scene.add(box(0.5, 0.05, 2.55, toon(PAL.snow), { pos: [x1 - 0.05, floorY + 0.02, Z], cast: false }));
  const inSnow = snowMound(0.9, 0.12, 1.4, PAL.snow, true);
  inSnow.position.set(x1 - 0.8, floorY + 0.08, Z + 0.3);
  scene.add(inSnow);

  // ---- interior ----
  const innerWall = toon(0xa9b8c2);
  // back wall inner panel (x0+0.1) facing +x
  scene.add(box(0.04, H - 0.2, dZ - 0.3, innerWall, { pos: [x0 + 0.185, H / 2, Z], cast: false }));
  // ceiling
  scene.add(box(wX - 0.2, 0.05, dZ - 0.2, toon(0x6c7882), { pos: [X, H - 0.08, Z], cast: false }));

  // chalkboard on back wall facing +x
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.14), new THREE.MeshBasicMaterial({ map: chalkboardTexture() }));
  chalk.rotation.y = Math.PI / 2;
  chalk.position.set(x0 + 0.235, 1.0, Z - 0.1);
  scene.add(chalk);
  scene.add(box(0.06, 1.26, 2.32, toon(0x5b4130), { pos: [x0 + 0.19, 1.0, Z - 0.1], cast: false }));

  // fluorescent light bar
  const fluor = box(0.14, 0.08, 2.2, basic(0xe8f6ff), { pos: [X + 0.1, H - 0.24, Z], cast: false });
  scene.add(fluor);
  const fluorHousing = box(0.26, 0.12, 2.4, toon(0xcfd8dd), { pos: [X + 0.1, H - 0.15, Z], cast: false });
  scene.add(fluorHousing);
  const wLight = new THREE.PointLight(0xe6f6ff, 18, 8, 1.7);
  wLight.position.set(X + 1.1, H - 0.65, Z + 0.1);
  scene.add(wLight);
  const wGlow = makeGlow(0xd8f2ff, 2.2, 0.35);
  wGlow.position.set(X + 0.1, H - 0.5, Z);
  scene.add(wGlow);

  // chest freezer along left (-z) wall
  const freezer = new THREE.Group();
  freezer.position.set(x0 + 1.1, floorY, z0 + 0.42);
  const fzBody = box(1.5, 0.82, 0.72, toon(0xdde5e9), { pos: [0, 0.41, 0] });
  outline(fzBody, 35);
  freezer.add(fzBody);
  const fzLid = box(1.54, 0.1, 0.76, toon(0xb9c4cc), { pos: [0, 0.87, 0] });
  freezer.add(fzLid);
  const fzSnow = snowMound(0.65, 0.13, 0.34, PAL.snow, true);
  fzSnow.position.set(-0.2, 0.95, 0);
  freezer.add(fzSnow);
  freezer.add(box(0.9, 0.05, 0.06, toon(0x4b5761), { pos: [0, 0.72, 0.37], cast: false }));
  scene.add(freezer);

  // fish box stacks inside
  makeBoxStack(scene, x1 - 0.95, floorY, z1 - 0.78, [0xe4eaee, 0x8fb6d4, 0xdfe6ea]);
  makeBoxStack(scene, x1 - 0.85, floorY, z0 + 0.72, [0xe6ebee, 0x2f669d, 0xe6ebee], 0.15);

  // scale table near door
  const scaleG = new THREE.Group();
  scaleG.position.set(x1 - 1.95, floorY, z1 - 0.68);
  const tb = box(0.8, 0.07, 0.65, toon(0x6f5a44), { pos: [0, 0.68, 0] });
  outline(tb, 35);
  scaleG.add(tb);
  for (const [lx, lz] of [[-0.32, -0.25], [0.32, -0.25], [-0.32, 0.25], [0.32, 0.25]]) {
    scaleG.add(cyl(0.03, 0.03, 0.68, toon(0x4b4238), 5, { pos: [lx, 0.34, lz] }));
  }
  // scale body
  const scaleBody = box(0.4, 0.16, 0.42, toon(0x3f6d5a), { pos: [-0.1, 0.8, 0] });
  outline(scaleBody, 35);
  scaleG.add(scaleBody);
  const tray = cyl(0.24, 0.24, 0.04, toon(0xaeb8bd), 14, { pos: [-0.1, 0.92, 0] });
  scaleG.add(tray);
  const dialTex = canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2efe2'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 60, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#2c3338'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(w / 2, h / 2, 56, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = '#2c3338'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      ctx.beginPath(); ctx.moveTo(w / 2 + Math.cos(a) * 42, h / 2 + Math.sin(a) * 42); ctx.lineTo(w / 2 + Math.cos(a) * 52, h / 2 + Math.sin(a) * 52); ctx.stroke();
    }
    ctx.strokeStyle = '#b5362c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + 26, h / 2 - 26); ctx.stroke();
  });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), new THREE.MeshBasicMaterial({ map: dialTex }));
  dial.rotation.y = Math.PI / 2;
  dial.position.set(0.11, 0.8, 0.02);
  scaleG.add(dial);
  scene.add(scaleG);

  // hanging rain boots on back wall right side
  const bootCols = [0xd7b13a, 0x3f6b8f];
  bootCols.forEach((c, i) => {
    const bg = new THREE.Group();
    const m = toon(c);
    const shaft = cyl(0.085, 0.1, 0.45, m, 8, { pos: [0, 0.2, 0] });
    const foot = box(0.18, 0.12, 0.32, m, { pos: [0.05, -0.02, 0.08] });
    outline(shaft, 40); outline(foot, 40);
    bg.add(shaft, foot);
    bg.position.set(x0 + 0.3, 1.55, z1 - 0.24 - i * 0.24);
    bg.rotation.y = Math.PI / 2;
    scene.add(bg);
    scene.add(cyl(0.016, 0.016, 0.16, toon(0x2a3038), 4, { pos: [x0 + 0.26, 1.86, z1 - 0.24 - i * 0.24] }));
  });

  // puddle + floating ice on floor near shutter
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(1, 16),
    new THREE.MeshBasicMaterial({ color: 0x3b8ea3, transparent: true, opacity: 0.9, depthWrite: false })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.scale.set(1.15, 0.78, 1);
  puddle.position.set(x1 - 1.25, floorY + 0.025, Z + 0.4);
  scene.add(puddle);
  const puddleSheen = new THREE.Mesh(
    new THREE.CircleGeometry(1, 16),
    new THREE.MeshBasicMaterial({ color: 0xa9d6e2, transparent: true, opacity: 0.24, depthWrite: false })
  );
  puddleSheen.rotation.x = -Math.PI / 2;
  puddleSheen.scale.set(0.7, 0.45, 1);
  puddleSheen.position.set(x1 - 1.35, floorY + 0.03, Z + 0.45);
  scene.add(puddleSheen);
  const iceCubeMat = new THREE.MeshToonMaterial({ color: 0xcdecf6, transparent: true, opacity: 0.85 });
  const puddleIce = [];
  for (let i = 0; i < 11; i++) {
    const s = rr(0.1, 0.2);
    const ice = new THREE.Mesh(new THREE.BoxGeometry(s, 0.06, s * rr(0.8, 1.3)), iceCubeMat);
    ice.position.set(x1 - rr(0.45, 1.9), floorY + 0.05, Z + rr(-0.25, 1.0));
    ice.rotation.y = rand() * 3;
    scene.add(ice);
    puddleIce.push({ ice, ph: rand() * 6, y: ice.position.y });
  }
  onUpdate((t) => {
    for (const p of puddleIce) p.ice.position.y = p.y + Math.sin(t * 1.3 + p.ph) * 0.01;
  });

  // wind-blown snow under shutter (interior sprites)
  const inSnowPuffs = [];
  const puffTex = canvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(245,250,255,0.45)'); g.addColorStop(1, 'rgba(240,248,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const puffMat = new THREE.SpriteMaterial({ map: puffTex, color: 0xeaf4fc, transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(puffMat.clone());
    s.position.set(x1 - 0.3, floorY + 0.2, Z + rr(-1.0, 1.0));
    s.scale.setScalar(0.5);
    scene.add(s);
    inSnowPuffs.push({ s, ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const p of inSnowPuffs) {
      const life = (t * 0.55 + p.ph) % 1;
      p.s.position.x = x1 - 0.1 - life * 1.4;
      p.s.position.y = floorY + 0.15 + Math.sin(life * 5) * 0.12 + life * 0.3;
      p.s.material.opacity = Math.sin(life * Math.PI) * 0.35;
      p.s.scale.setScalar(0.3 + life * 0.7);
    }
  });

  // roof snow slide event hook (chunk positions)
  return {
    group: g,
    roofSlidePos: new THREE.Vector3(x1 + 0.2, H + 0.2, Z + 1.2),
  };
}

function buildWaitingRoom(scene) {
  const X = -9.8, Z = 6.3;
  const wX = 4.2, dZ = 4.0, H = 2.75;
  const x0 = X - wX / 2, x1 = X + wX / 2;
  const z0 = Z - dZ / 2, z1 = Z + dZ / 2;
  const floorY = 0.14;
  const wallOuter = toon(0x586571);
  const wallInner = toon(0xe6cfa4);
  const frameMat = toon(0xe9eef2);

  // floor slab + wood floor
  const slab = box(wX, 0.2, dZ, toon(PAL.concreteDark), { pos: [X, 0.08, Z], cast: false });
  scene.add(slab);
  const woodFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(wX - 0.16, dZ - 0.16),
    new THREE.MeshToonMaterial({ map: canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#9b764d'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 21) {
        ctx.fillStyle = `rgba(${60 + rand() * 30},${40 + rand() * 20},${24 + rand() * 12},0.5)`;
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = `rgba(210,170,120,${0.06 + rand() * 0.08})`;
        ctx.fillRect(rand() * w * 0.5, y + 2, 40 + rand() * 100, 17);
      }
    }) })
  );
  woodFloor.rotation.x = -Math.PI / 2;
  woodFloor.position.set(X, floorY + 0.005, Z);
  woodFloor.receiveShadow = true;
  scene.add(woodFloor);

  // exterior walls: back (-x), side -z, side +z lower + pillars, roof
  const back = box(0.16, H, dZ, wallOuter, { pos: [x0 + 0.08, H / 2, Z] });
  outline(back, 35); scene.add(back);
  scene.add(box(0.04, H - 0.16, dZ - 0.16, wallInner, { pos: [x0 + 0.18, H / 2, Z], cast: false }));
  // side -z full wall
  const sideBack = box(wX, H, 0.16, wallOuter, { pos: [X, H / 2, z0 + 0.08] });
  outline(sideBack, 35); scene.add(sideBack);
  scene.add(box(wX - 0.2, H - 0.16, 0.04, wallInner, { pos: [X, H / 2, z0 + 0.18], cast: false }));
  // side +z: lower wall + glass above
  const lowerH = 0.92;
  const sideFrontLow = box(wX, lowerH, 0.16, wallOuter, { pos: [X, lowerH / 2, z1 - 0.08] });
  outline(sideFrontLow, 35); scene.add(sideFrontLow);
  const sideFrontTop = box(wX, H - 2.42, 0.16, wallOuter, { pos: [X, 2.58, z1 - 0.08] });
  scene.add(sideFrontTop);
  // corner posts
  for (const [px, pz] of [[x1 - 0.06, z0 + 0.06], [x1 - 0.06, z1 - 0.06], [x0 + 0.06, z1 - 0.06], [x0 + 0.06, z0 + 0.06]]) {
    scene.add(box(0.16, H, 0.16, frameMat, { pos: [px, H / 2, pz] }));
  }
  // roof
  const roof = box(wX + 0.45, 0.16, dZ + 0.45, toon(0x4d5862), { pos: [X, H + 0.08, Z], rot: [0, 0, -0.03] });
  outline(roof, 35); scene.add(roof);
  // snow roof
  const roofSnow = snowSlab(wX + 0.4, 0.34, dZ + 0.4, PAL.snow);
  roofSnow.position.set(X, H + 0.2, Z);
  scene.add(roofSnow);
  const roofSnow2 = snowMound((wX + 0.2) * 0.45, 0.18, (dZ + 0.2) * 0.4, PAL.snow, true);
  roofSnow2.position.set(X - 0.6, H + 0.42, Z - 0.15);
  scene.add(roofSnow2);
  const roofSnow3 = snowMound((wX + 0.1) * 0.36, 0.16, (dZ + 0.1) * 0.35, PAL.snow, true);
  roofSnow3.position.set(X + 0.7, H + 0.42, Z + 0.3);
  scene.add(roofSnow3);
  // icicles on eaves
  addIcicleRow(scene, x1 + 0.24, H + 0.02, z0 - 0.2, x1 + 0.24, z1 + 0.2, 13, { len: 0.56, thick: 0.06 });
  addIcicleRow(scene, x0 - 0.2, H + 0.02, z1 + 0.24, x1 + 0.22, z1 + 0.24, 13, { len: 0.52, thick: 0.055 });
  addIcicleRow(scene, x0 - 0.22, H + 0.02, z0 - 0.2, x0 - 0.22, z1 + 0.2, 8, { len: 0.45, thick: 0.05 });

  // ---- glass curtain walls ----
  const gy0 = lowerH + 0.02, gy1 = 2.48, gh = gy1 - gy0, gy = (gy0 + gy1) / 2;
  // +x front glass: panels along z, door at z 7.35..8.1
  const doorZ0 = 7.3, doorZ1 = 8.05;
  const xg = x1 - 0.04;
  // top transom beam & base rail
  scene.add(box(0.14, 0.12, dZ, frameMat, { pos: [xg, 2.52, Z] }));
  scene.add(box(0.14, 0.16, dZ, frameMat, { pos: [xg, 0.16, Z] }));
  // vertical mullions
  for (const mz of [z0 + 0.12, 5.25, 6.25, doorZ0, doorZ1, z1 - 0.12]) {
    scene.add(box(0.12, gy1 - 0.1, 0.08, frameMat, { pos: [xg, (gy1 + 0.1) / 2, mz] }));
  }
  // glass panes +x (all except door which is also glass door with frame)
  const paneMatFog = new THREE.MeshBasicMaterial({ map: fingerFogTexture(), transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide });
  const frontSpans = [[z0 + 0.14, 5.21], [5.29, 6.21], [6.29, doorZ0 - 0.04], [doorZ0 + 0.04, doorZ1 - 0.04], [doorZ1 + 0.04, z1 - 0.14]];
  frontSpans.forEach(([za, zb], i) => {
    const w = zb - za;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, gh), glassMat);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(xg, gy, (za + zb) / 2);
    scene.add(pane);
  });
  // condensation/finger drawing on +x panes lower part (two big panes)
  [[z0 + 0.16, 5.85], [5.95, doorZ0 - 0.06]].forEach(([za, zb], i) => {
    const w = zb - za;
    const fog = new THREE.Mesh(new THREE.PlaneGeometry(w, gh), paneMatFog);
    fog.rotation.y = Math.PI / 2;
    fog.position.set(xg - 0.01, gy, (za + zb) / 2);
    fog.renderOrder = 3;
    scene.add(fog);
  });
  // door glass + handle + slightly ajar frame
  const doorG = new THREE.Group();
  doorG.position.set(xg + 0.02, 0, (doorZ0 + doorZ1) / 2);
  const doorW = doorZ1 - doorZ0 - 0.08;
  doorG.add(box(0.07, 0.1, doorW, frameMat, { pos: [0, 2.36, 0] }));
  doorG.add(box(0.07, 0.12, doorW, frameMat, { pos: [0, 0.2, 0] }));
  doorG.add(box(0.07, 2.25, 0.08, frameMat, { pos: [0, 1.28, -doorW / 2 + 0.04] }));
  doorG.add(box(0.07, 2.25, 0.08, frameMat, { pos: [0, 1.28, doorW / 2 - 0.04] }));
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.12, 2.02), new THREE.MeshBasicMaterial({ color: 0xffe1a0, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
  doorGlass.rotation.y = Math.PI / 2;
  doorGlass.position.set(0.03, 1.3, 0);
  doorG.add(doorGlass);
  doorG.add(box(0.08, 0.5, 0.05, toon(0x3a4248), { pos: [0.09, 1.15, doorW / 2 - 0.16] }));
  doorG.rotation.y = -0.35;
  scene.add(doorG);
  // warm glow leaking from doorway
  const doorGlow = makeGlow(0xffc56b, 2.2, 0.5);
  doorGlow.position.set(xg + 0.25, 1.1, 7.6);
  scene.add(doorGlow);

  // +z side glass above lower wall
  const zf = z1 - 0.04;
  for (const mx of [x0 + 0.14, X - 0.7, X + 0.7, x1 - 0.14]) {
    scene.add(box(0.08, gy1 - lowerH, 0.12, frameMat, { pos: [mx, lowerH + (gy1 - lowerH) / 2, zf] }));
  }
  const sidePane = new THREE.Mesh(new THREE.PlaneGeometry(wX - 0.24, gy1 - lowerH - 0.04), glassMat);
  sidePane.position.set(X, lowerH + (gy1 - lowerH) / 2, zf);
  scene.add(sidePane);
  const sideFog = new THREE.Mesh(new THREE.PlaneGeometry(wX - 0.24, gy1 - lowerH - 0.04), new THREE.MeshBasicMaterial({
    map: canvasTex(512, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(235,246,252,0.05)');
      g.addColorStop(0.55, 'rgba(235,246,252,0.35)');
      g.addColorStop(1, 'rgba(242,250,255,0.85)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide,
  }));
  sideFog.position.set(X, lowerH + (gy1 - lowerH) / 2, zf - 0.01);
  sideFog.renderOrder = 3;
  scene.add(sideFog);

  // ---- interior ----
  const wood = toon(0x6a4226);
  const woodDark = toon(0x432a19);
  const warmWallMat = new THREE.MeshBasicMaterial({ color: 0xc4a26c });

  // back wall interior panel
  scene.add(box(0.05, H - 0.2, dZ - 0.3, warmWallMat, { pos: [x0 + 0.21, H / 2, Z], cast: false }));
  // ceiling
  scene.add(box(wX - 0.2, 0.05, dZ - 0.2, new THREE.MeshBasicMaterial({ color: 0xb3925f }), { pos: [X, H - 0.1, Z], cast: false }));

  // bench along back wall
  const bench = new THREE.Group();
  bench.position.set(-11.15, floorY, 6.7);
  // seat
  const seat = box(0.58, 0.08, 2.7, wood, { pos: [0, 0.48, 0] });
  outline(seat, 40);
  bench.add(seat);
  // backrest slats
  for (let i = 0; i < 3; i++) {
    bench.add(box(0.06, 0.16, 2.7, wood, { pos: [-0.32, 0.72 + i * 0.2, 0] }));
  }
  bench.add(box(0.08, 1.0, 0.08, woodDark, { pos: [-0.3, 0.78, -1.25] }));
  bench.add(box(0.08, 1.0, 0.08, woodDark, { pos: [-0.3, 0.78, 1.25] }));
  for (const lz of [-1.2, 1.2]) {
    for (const lx of [-0.22, 0.22]) {
      bench.add(box(0.07, 0.46, 0.07, woodDark, { pos: [lx, 0.23, lz] }));
    }
  }
  scene.add(bench);

  // instrument cases on bench
  const cases = [];
  for (let i = 0; i < 2; i++) {
    const cg = new THREE.Group();
    const cw = 0.5, ch = 0.62, cd = 0.26;
    const caseMat = new THREE.MeshBasicMaterial({ color: 0xaeb8bf });
    const caseRib = new THREE.MeshBasicMaterial({ color: 0x76828a });
    const caseTrim = new THREE.MeshBasicMaterial({ color: 0x5d6870 });
    const body = box(cd, ch, cw, caseMat, { pos: [0, ch / 2, 0] });
    outline(body, 35);
    cg.add(body);
    // ribbed lines & corners
    for (const yy of [0.18, 0.42]) cg.add(box(cd + 0.02, 0.035, cw + 0.015, caseRib, { pos: [0, yy, 0], cast: false }));
    cg.add(box(cd + 0.02, 0.05, cw + 0.02, caseTrim, { pos: [0, ch, 0], cast: false }));
    // corners
    for (const sy of [0.05, ch - 0.05]) for (const sz of [-cw / 2 + 0.04, cw / 2 - 0.04]) {
      cg.add(box(cd + 0.04, 0.09, 0.09, caseTrim, { pos: [0, sy, sz], cast: false }));
    }
    // handle
    cg.add(box(cd + 0.04, 0.05, 0.24, caseTrim, { pos: [0, ch + 0.12, 0] }));
    cg.add(box(cd + 0.04, 0.12, 0.03, caseTrim, { pos: [0, ch + 0.07, 0.12] }));
    cg.add(box(cd + 0.04, 0.12, 0.03, caseTrim, { pos: [0, ch + 0.07, -0.12] }));
    // latches
    for (const sz of [-0.16, 0.16]) cg.add(box(cd + 0.05, 0.08, 0.07, new THREE.MeshBasicMaterial({ color: 0xd9c26a }), { pos: [0, ch - 0.1, sz], cast: false }));
    cg.position.set(0.28 + i * 0.03, 0.53, -0.72 + i * 0.62);
    cg.rotation.y = i === 0 ? 0.06 : -0.04;
    cg.rotation.z = i === 0 ? 0.02 : -0.03;
    bench.add(cg);
    cases.push(cg);
  }
  // thick scarf draped over first case
  const scarfG = new THREE.Group();
  const scarfMat = toon(0xd2453a);
  const scarfStripe = toon(0xf0e2c2);
  const scarf1 = box(0.62, 0.06, 0.34, scarfMat, { pos: [0, 0, 0] });
  scarfG.add(scarf1);
  scarfG.add(box(0.63, 0.065, 0.07, scarfStripe, { pos: [0, 0.005, -0.08], cast: false }));
  // hanging tail
  scarfG.add(box(0.07, 0.45, 0.3, scarfMat, { pos: [0.3, -0.2, 0.02] }));
  scarfG.add(box(0.075, 0.08, 0.31, scarfStripe, { pos: [0.3, -0.36, 0.02], cast: false }));
  scarfG.position.set(4.3, 1.24, 6.64 - 6.7); // will add to bench coords later; add directly bench-relative:
  scarfG.position.set(0.36, 0.62 + 0.61, -0.62);
  bench.add(scarfG);
  // gloves next to cases
  const gloveMat = toon(0x6d5a4a);
  for (let i = 0; i < 2; i++) {
    const gl = new THREE.Group();
    const palm = box(0.13, 0.035, 0.16, gloveMat, { pos: [0, 0, 0] });
    gl.add(palm);
    gl.add(box(0.045, 0.035, 0.08, gloveMat, { pos: [0.07, 0, 0.03] }));
    gl.add(box(0.08, 0.04, 0.09, gloveMat, { pos: [-0.08, 0, 0.06] }));
    gl.position.set(0.33 + i * 0.03, 0.53, 0.55 + i * 0.2);
    gl.rotation.y = 0.4 + i * 0.5;
    bench.add(gl);
  }

  // timetable poster on back wall facing +x
  const tt = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ map: timetableTexture() }));
  tt.rotation.y = Math.PI / 2;
  tt.position.set(x0 + 0.25, 1.62, 5.1);
  scene.add(tt);
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.32), new THREE.MeshBasicMaterial({ map: cancelNoteTexture() }));
  note.rotation.y = Math.PI / 2;
  note.rotation.z = -0.09;
  note.position.set(x0 + 0.26, 1.42, 5.15);
  scene.add(note);
  scene.add(box(0.03, 0.08, 0.08, toon(0xc9b26a), { pos: [x0 + 0.27, 1.55, 5.15], cast: false }));

  // crooked wall clock
  const clockFace = canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2ecdc'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 60, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#3a3a38'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(w / 2, h / 2, 55, 0, 6.3); ctx.stroke();
    ctx.fillStyle = '#3a3a38'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = i * Math.PI / 6 - Math.PI / 2;
      ctx.fillText(String(i), w / 2 + Math.cos(a) * 39, h / 2 + Math.sin(a) * 39);
    }
    ctx.strokeStyle = '#2e2e2e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 - 16, h / 2 - 20); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 + 20, h / 2 - 26); ctx.stroke();
  });
  const clock = new THREE.Group();
  const cf = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), new THREE.MeshBasicMaterial({ map: clockFace }));
  cf.rotation.y = Math.PI / 2;
  clock.add(cf);
  clock.add(torus(0.26, 0.035, toon(0x4a3a2c), { rot: [0, Math.PI / 2, 0] }));
  clock.position.set(x0 + 0.25, 2.05, 6.6);
  clock.rotation.x = 0.16;
  clock.rotation.z = 0.12;
  scene.add(clock);

  // side cabinet with kettle and radio
  const cab = new THREE.Group();
  cab.position.set(-10.5, floorY, 4.72);
  const cabBody = box(1.7, 0.86, 0.58, wood, { pos: [0, 0.43, 0] });
  outline(cabBody, 35);
  cab.add(cabBody);
  cab.add(box(1.74, 0.06, 0.62, woodDark, { pos: [0, 0.89, 0] }));
  for (const dx of [-0.42, 0.42]) {
    cab.add(box(0.55, 0.62, 0.03, woodDark, { pos: [dx, 0.45, 0.3], cast: false }));
    cab.add(sph(0.03, toon(0xd9c26a), { pos: [dx + (dx < 0 ? 0.18 : -0.18), 0.45, 0.33] }));
  }
  // retro radio
  const radio = new THREE.Group();
  const rBody = box(0.52, 0.28, 0.2, toon(0x7a4a2c), { pos: [0, 0.14, 0] });
  outline(rBody, 35);
  radio.add(rBody);
  const rSpeaker = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.2), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 96, (ctx, w, h) => {
      ctx.fillStyle = '#c9b28a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#3a3028';
      for (let y = 8; y < h; y += 8) for (let x = 8; x < w; x += 8) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.3); ctx.fill(); }
    }), side: THREE.DoubleSide,
  }));
  rSpeaker.position.set(-0.1, 0.14, 0.105);
  radio.add(rSpeaker);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.1), basic(0xf2e2b8));
  dial.position.set(0.15, 0.16, 0.105);
  radio.add(dial);
  const pilot = sph(0.022, basic(0xffb23a), { pos: [0.15, 0.07, 0.11], cast: false });
  radio.add(pilot);
  const pilotGlow = makeGlow(0xffa030, 0.7, 0.8);
  pilotGlow.position.set(0.15, 0.07, 0.16);
  radio.add(pilotGlow);
  radio.add(cyl(0.008, 0.008, 0.45, toon(0x3a3a3a), 4, { pos: [0.22, 0.42, 0], rot: [0, 0, -0.3] }));
  radio.position.set(-0.35, 0.92, 0.02);
  radio.rotation.y = -0.1;
  cab.add(radio);
  // radio knob & pilot flicker
  onUpdate((t) => {
    const f = 0.65 + 0.35 * Math.sin(t * 3.1) * Math.sin(t * 1.3);
    pilotGlow.material.opacity = 0.55 + f * 0.35;
  });
  scene.add(cab);

  // steaming kettle on cabinet
  const kettle = new THREE.Group();
  kettle.position.set(-10.66, floorY + 0.92, 4.72);
  const kBody = sph(0.19, toon(0xb8c2c8), { pos: [0, 0.2, 0], scale: [1, 0.92, 1] });
  outline(kBody, 50);
  kettle.add(kBody);
  kettle.add(cyl(0.1, 0.13, 0.06, toon(0x8a959d), 10, { pos: [0, 0.4, 0] }));
  kettle.add(sph(0.035, toon(0x2e343a), { pos: [0, 0.45, 0] }));
  const spout = cyl(0.028, 0.045, 0.22, toon(0xb8c2c8), 7, { pos: [0.2, 0.24, 0], rot: [0, 0, -0.9] });
  kettle.add(spout);
  const handle = torus(0.15, 0.022, toon(0x2e343a), { pos: [0, 0.36, 0], rot: [0, Math.PI / 2, 0], arc: Math.PI });
  kettle.add(handle);
  scene.add(kettle);
  // steam sprites from spout
  const steamTex = canvasTex(96, 96, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const steam = [];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false }));
    sp.position.set(-10.4, floorY + 1.3, 4.72);
    scene.add(sp);
    steam.push({ sp, ph: i / 5 });
  }
  onUpdate((t) => {
    for (const st of steam) {
      const life = (t * 0.45 + st.ph) % 1;
      st.sp.position.set(-10.4 + Math.sin(life * 4 + st.ph * 5) * 0.12 + life * 0.2, floorY + 1.3 + life * 0.75, 4.72 + Math.cos(life * 3) * 0.1);
      st.sp.scale.setScalar(0.18 + life * 0.36);
      st.sp.material.opacity = Math.sin(life * Math.PI) * 0.55;
    }
  });

  // pothos plant in corner
  const plant = new THREE.Group();
  plant.position.set(-10.95, floorY, 7.55);
  plant.scale.setScalar(0.82);
  const pot = cyl(0.24, 0.18, 0.36, toon(0xb56b4a), 10, { pos: [0, 0.18, 0] });
  outline(pot, 40);
  plant.add(pot);
  const leafMat = toon(0x3f7a48, { side: THREE.DoubleSide });
  const stemMat = toon(0x355c34);
  const leafGeo = new THREE.SphereGeometry(0.5, 6, 4);
  leafGeo.scale(1, 0.08, 0.7);
  for (let i = 0; i < 12; i++) {
    const a = i * 1.1;
    const stemLen = rr(0.3, 0.62);
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const stem = cyl(0.014, 0.018, stemLen, stemMat, 4, {
      pos: [dir.x * stemLen * 0.35, 0.36 + rr(0, 0.2), dir.z * stemLen * 0.35],
      rot: [Math.PI / 2 - 0.5, 0, -a + Math.PI / 2],
    });
    plant.add(stem);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.scale.setScalar(rr(0.28, 0.46));
    leaf.position.set(dir.x * stemLen * 0.85, 0.32 + rr(0.0, 0.25), dir.z * stemLen * 0.85);
    leaf.rotation.set(rand(), rand() * 3, rand());
    plant.add(leaf);
  }
  scene.add(plant);

  // ceiling lamps & warm light
  const lampPositions = [[-10.1, 2.42, 5.4], [-9.5, 2.42, 7.2]];
  for (const [lx, ly, lz] of lampPositions) {
    const cord = cyl(0.012, 0.012, 0.3, toon(0x3a3a3a), 4, { pos: [lx, ly + 0.18, lz] });
    scene.add(cord);
    const shade = cyl(0.16, 0.26, 0.2, toon(0xd6b16a), 12, { pos: [lx, ly, lz] });
    scene.add(shade);
    scene.add(sph(0.08, basic(0xfff0c4), { pos: [lx, ly - 0.1, lz], cast: false }));
    const gl = makeGlow(0xffc46a, 1.5, 0.5);
    gl.position.set(lx, ly - 0.14, lz);
    scene.add(gl);
  }
  const wLight = new THREE.PointLight(0xffc46a, 7.2, 8.5, 1.8);
  wLight.position.set(-9.7, 1.95, 6.3);
  scene.add(wLight);
  const wLight2 = new THREE.PointLight(0xffd58c, 2.6, 5, 2);
  wLight2.position.set(-8.5, 1.5, 7.2);
  scene.add(wLight2);
  // warm glow outside
  const outsideGlow = makeGlow(0xffc46a, 2.4, 0.13);
  outsideGlow.position.set(-7.25, 1.6, 6.3);
  scene.add(outsideGlow);

  // drifting soft light patches on interior walls/ceiling
  const patchTex = canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,220,150,0.9)');
    g.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const patches = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({
      map: patchTex, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.position.set(x0 + 0.26, 1.2 + (i % 3) * 0.35, 5.2 + i * 0.55);
    m.rotation.y = Math.PI / 2;
    scene.add(m);
    patches.push({ m, ph: rand() * 6, base: m.position.clone(), axis: 'z' });
  }
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshBasicMaterial({
      map: patchTex, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    m.rotation.x = Math.PI / 2;
    m.position.set(-10.6 + i * 0.9, H - 0.16, 6.2 + i * 0.3);
    scene.add(m);
    patches.push({ m, ph: rand() * 6, base: m.position.clone(), axis: 'ceiling' });
  }
  onUpdate((t) => {
    for (const p of patches) {
      if (p.axis === 'z') {
        p.m.position.z = p.base.z + Math.sin(t * 0.55 + p.ph) * 0.28;
        p.m.position.y = p.base.y + Math.cos(t * 0.4 + p.ph) * 0.12;
        p.m.material.opacity = 0.1 + 0.08 * (0.5 + 0.5 * Math.sin(t * 0.9 + p.ph));
      } else {
        p.m.position.x = p.base.x + Math.sin(t * 0.45 + p.ph) * 0.25;
        p.m.position.z = p.base.z + Math.cos(t * 0.35 + p.ph) * 0.2;
        p.m.material.opacity = 0.09 + 0.07 * (0.5 + 0.5 * Math.sin(t * 0.8 + p.ph));
      }
    }
  });

  // footprints from quay to door to bench
  const printMat = new THREE.MeshBasicMaterial({ color: 0x7d95ac, transparent: true, opacity: 0.7, depthWrite: false });
  const printDark = new THREE.MeshBasicMaterial({ color: 0x536b82, transparent: true, opacity: 0.65, depthWrite: false });
  const pathOutside = [
    [-4.35, 8.85], [-5.0, 8.5], [-5.65, 8.55], [-6.3, 8.15], [-6.9, 7.95], [-7.35, 7.72],
  ];
  const pathInside = [
    [-8.15, 7.55], [-8.7, 7.35], [-9.2, 7.15], [-9.75, 6.95], [-10.25, 6.8],
  ];
  function addPrints(path, y, mat, scale) {
    const g = new THREE.Group();
    path.forEach(([x, z], i) => {
      for (let k = 0; k < 2; k++) {
        const prev = path[Math.max(0, i - 1)];
        const next = path[Math.min(path.length - 1, i + 1)];
        const dx = next[0] - prev[0], dz = next[1] - prev[1];
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const off = (k === 0 ? -1 : 1) * 0.11;
        const foot = new THREE.Mesh(new THREE.CircleGeometry(1, 10), mat);
        foot.rotation.x = -Math.PI / 2;
        foot.rotation.z = Math.atan2(dx, dz) + (k === 0 ? 0.15 : -0.15);
        foot.scale.set(0.045 * scale, 0.095 * scale, 1);
        foot.position.set(x + (k - 0.5) * 0.06 + nx * off, y, z + (k - 0.5) * 0.06 + nz * off);
        g.add(foot);
      }
    });
    scene.add(g);
  }
  addPrints(pathOutside, 0.142, printMat, 1.15);
  addPrints(pathOutside.slice(4), 0.142, printDark, 0.95);
  addPrints(pathInside, floorY + 0.018, printDark, 0.95);

  return {
    group: new THREE.Group(),
    roofSlidePos: new THREE.Vector3(x1 + 0.15, H + 0.2, 6.6),
  };
}

function vendingFrontTexture() {
  return canvasTex(256, 512, (ctx, w, h) => {
    // backlit display
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fbe9bd'); g.addColorStop(0.55, '#f6d998'); g.addColorStop(1, '#e2ba74');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // header strip
    ctx.fillStyle = '#b83a32'; ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 34px "Yu Gothic","Meiryo",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('つめた〜い', w / 2, 39);
    // shelves with drinks
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const y = 86 + r * 96;
      ctx.fillStyle = 'rgba(90,80,60,0.28)'; ctx.fillRect(14, y + 66, w - 28, 7);
      for (let i = 0; i < 5; i++) {
        const x = 28 + i * 42;
        const cols = ['#d8452f', '#2e6da4', '#e2a530', '#3e8a55', '#b0492f', '#f2efe2'];
        ctx.fillStyle = cols[(i + r) % cols.length];
        const bw = 24, bh = 56;
        if ((i + r) % 2 === 0) {
          ctx.fillRect(x, y + 8, bw, bh);
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x + 3, y + 12, 5, bh - 10);
          ctx.fillStyle = '#f4f0e6'; ctx.fillRect(x, y + 34, bw, 12);
        } else {
          ctx.beginPath(); ctx.roundRect(x + 2, y + 20, bw - 4, bh - 12, 6); ctx.fill();
          ctx.fillStyle = '#ddd'; ctx.fillRect(x + 8, y + 4, bw - 16, 16);
        }
      }
      // price buttons
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#3a3b3c'; ctx.fillRect(30 + i * 42, y + 74, 20, 8);
        ctx.fillStyle = '#ffd9a0'; ctx.fillRect(32 + i * 42, y + 76, 16, 3);
      }
    }
    // bottom panel: coin slot & pickup
    ctx.fillStyle = '#2c3136'; ctx.fillRect(0, 452, w, 60);
    ctx.fillStyle = '#d9d2c0'; ctx.fillRect(28, 464, 60, 34);
    ctx.fillStyle = '#8b8f94'; ctx.fillRect(150, 462, 40, 12);
    ctx.fillStyle = '#e8c66a'; ctx.fillRect(205, 462, 18, 28);
    // frost condensation at bottom corners
    ctx.fillStyle = 'rgba(235,248,255,0.35)'; ctx.fillRect(0, 400, w, 52);
  });
}

export function buildVending(scene) {
  const g = new THREE.Group();
  g.position.set(-4.75, 0.1, 6.1);
  g.rotation.y = -0.52;
  const W = 1.02, D = 0.78, H = 1.88;
  const bodyMat = toon(0xc9d1d4);
  const body = box(D, H, W, bodyMat, { pos: [0, H / 2, 0] });
  outline(body, 35);
  g.add(body);
  // rust patches on sides
  for (let i = 0; i < 6; i++) {
    const r = box(0.02, rr(0.12, 0.34), rr(0.1, 0.25), toon(PAL.rust), { pos: [D / 2 + 0.005, rr(0.3, 1.6), rr(-W / 2 + 0.2, W / 2 - 0.2)], cast: false });
    g.add(r);
  }
  // glowing front panel facing +x
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, H - 0.22), new THREE.MeshBasicMaterial({ map: vendingFrontTexture() }));
  front.rotation.y = Math.PI / 2;
  front.position.set(D / 2 + 0.011, H / 2 + 0.05, 0);
  g.add(front);
  // glass overlay with frost
  const vGlass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, H - 0.22), new THREE.MeshBasicMaterial({
    color: 0xcfe6f2, transparent: true, opacity: 0.14, depthWrite: false,
  }));
  vGlass.rotation.y = Math.PI / 2;
  vGlass.position.set(D / 2 + 0.02, H / 2 + 0.05, 0);
  g.add(vGlass);
  const frostPatch = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.18, 0.5), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(235,248,255,0)');
      gr.addColorStop(1, 'rgba(235,248,255,0.7)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 24; i++) { ctx.beginPath(); ctx.moveTo(rand() * w, rand() * h); ctx.lineTo(rand() * w, rand() * h); ctx.stroke(); }
    }), transparent: true, opacity: 0.8, depthWrite: false,
  }));
  frostPatch.rotation.y = Math.PI / 2;
  frostPatch.position.set(D / 2 + 0.024, 0.45, 0);
  g.add(frostPatch);

  // side stripe/branding
  const sideBrand = box(0.02, 0.28, W - 0.14, toon(0xb83a32), { pos: [D / 2 + 0.012, H - 0.16, 0], cast: false });
  g.add(sideBrand);

  // snow on top
  const snowTop = snowMound(D * 0.7, 0.22, W * 0.65, PAL.snow, true);
  snowTop.position.set(0, H + 0.1, 0);
  g.add(snowTop);

  // rusted rain awning
  const awn = new THREE.Group();
  const awnMat = toon(0x7f4e35);
  const awnSlab = box(0.86, 0.07, W + 0.42, awnMat, { pos: [0.26, 0, 0], rot: [0, 0, 0.16] });
  outline(awnSlab, 35);
  awn.add(awnSlab);
  // corrugation lines
  for (let i = 0; i < 5; i++) {
    awn.add(box(0.88, 0.025, 0.05, toon(0x633c29), { pos: [0.26, 0.045, -W / 2 - 0.1 + i * 0.28], rot: [0, 0, 0.16], cast: false }));
  }
  // support brackets
  for (const sz of [-W / 2 - 0.05, W / 2 + 0.05]) {
    awn.add(box(0.5, 0.04, 0.04, toon(0x3e3a36), { pos: [0.24, -0.14, sz], rot: [0, 0, 0.5] }));
  }
  const awnSnow = snowMound(0.5, 0.13, W * 0.62, PAL.snow, true);
  awnSnow.position.set(0.2, 0.13, 0);
  awn.add(awnSnow);
  awn.position.set(D / 2 - 0.05, H + 0.22, 0);
  g.add(awn);
  // icicles on awning edge (front x edge ~ 0.7 local)
  addIcicleRow(awn, 0.66, -0.02, -W / 2 - 0.1, 0.66, W / 2 + 0.1, 10, { len: 0.5, thick: 0.045 });
  // addIcicleRow assumes local coords, awn has rotation none; it's a child of awn already? It adds to parent awn with coords; good.

  // warm point light & glow
  const vLight = new THREE.PointLight(0xffd28a, 5.5, 5, 2);
  vLight.position.set(D / 2 + 0.6, 1.35, 0);
  g.add(vLight);
  const vGlow = makeGlow(0xffca70, 2.1, 0.4);
  vGlow.position.set(D / 2 + 0.35, 1.3, 0);
  g.add(vGlow);
  vendingRefs.light = vLight;
  vendingRefs.glow = vGlow;
  vendingRefs.front = front;
  vendingRefs.frontMat = front.material;
  scene.add(g);
  return g;
}

export const vendingRefs = {};

function harborSignTexture() {
  return canvasTex(512, 384, (ctx, w, h) => {
    ctx.fillStyle = '#d9d4c2'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d5a7a'; ctx.fillRect(0, 0, w, 118);
    ctx.fillStyle = '#eef2ee'; ctx.font = 'bold 70px "Yu Gothic","Meiryo",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('白鷗漁港', w / 2, 88);
    ctx.fillStyle = '#a8322a'; ctx.font = 'bold 56px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('注意落水', w / 2, 214);
    ctx.fillStyle = '#3c4a54'; ctx.font = '26px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('SHIRAKAMOME FISHING PORT', w / 2, 268);
    // faded/peeling
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120,118,108,${0.08 + rand() * 0.18})`;
      ctx.beginPath(); ctx.arc(rand() * w, rand() * h, 4 + rand() * 16, 0, 6.3); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,66,70,0.5)'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10);
    for (const [bx, by] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) {
      ctx.fillStyle = '#6b6f72'; ctx.beginPath(); ctx.arc(bx, by, 9, 0, 6.3); ctx.fill();
    }
  });
}

function alertNoticeTexture() {
  return canvasTex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f4f1e6'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b02a24'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#b02a24'; ctx.font = 'bold 56px "Yu Gothic","Meiryo",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('大雪警報', w / 2, 92);
    ctx.fillStyle = '#23282c'; ctx.font = 'bold 50px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('出航禁止', w / 2, 176);
    ctx.fillStyle = '#3a4348'; ctx.font = '24px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('白鷗漁港 漁業協同組合', w / 2, 236);
    ctx.fillStyle = '#525a5e'; ctx.font = '20px "Yu Gothic","Meiryo",sans-serif';
    ctx.fillText('本日 終日 航行を見合わせる', w / 2, 270);
    // wet stain & snow
    const g = ctx.createLinearGradient(0, h - 70, 0, h);
    g.addColorStop(0, 'rgba(90,110,125,0)'); g.addColorStop(1, 'rgba(90,110,125,0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, h - 70, w, 70);
    ctx.fillStyle = 'rgba(240,247,252,0.65)';
    ctx.beginPath(); ctx.ellipse(w * 0.3, h * 0.28, 34, 12, 0.3, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.75, h * 0.08, 40, 10, -0.2, 0, 6.3); ctx.fill();
  });
}

export function buildSigns(scene) {
  // sign board near stairs, facing +x/+z diagonal
  const g = new THREE.Group();
  g.position.set(-4.05, 0.06, 2.35);
  g.rotation.y = 0.62;
  const postMat = toon(0x5c564c);
  for (const sx of [-0.7, 0.7]) {
    const p = cyl(0.06, 0.075, 2.1, postMat, 7, { pos: [sx, 1.05, 0] });
    outline(p, 40);
    g.add(p);
    g.add(snowMound(0.15, 0.09, 0.15, PAL.snow, true).translateX(sx).translateY(2.12));
  }
  // board
  const board = box(1.56, 1.12, 0.09, toon(0x7d6a52), { pos: [0, 1.5, 0] });
  outline(board, 35);
  g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.04), new THREE.MeshBasicMaterial({ map: harborSignTexture() }));
  face.position.set(0, 1.5, 0.052);
  g.add(face);
  // new alert notice posted to the right side, slightly tilted, curled corner
  const noticeG = new THREE.Group();
  noticeG.position.set(0.45, 1.42, 0.065);
  noticeG.rotation.z = -0.07;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.66), new THREE.MeshBasicMaterial({ map: alertNoticeTexture(), side: THREE.DoubleSide }));
  noticeG.add(paper);
  const curlTex = alertNoticeTexture();
  const curl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xdedbd0, side: THREE.DoubleSide }));
  curl.position.set(0.18, -0.26, 0.02);
  curl.rotation.set(-0.4, 0.5, 0.5);
  noticeG.add(curl);
  // snow dusting on notice top
  const nSnow = snowMound(0.24, 0.05, 0.08, PAL.snow, true);
  nSnow.position.set(0, 0.3, 0.03);
  noticeG.add(nSnow);
  // tape pieces
  for (const [tx, ty] of [[-0.2, 0.3], [0.2, 0.3]]) {
    noticeG.add(box(0.1, 0.05, 0.01, toon(0xd9d4c0), { pos: [tx, ty, 0.01], cast: false }));
  }
  g.add(noticeG);
  // snow on top of board
  const bSnow = snowMound(0.7, 0.11, 0.14, PAL.snow, true);
  bSnow.position.set(-0.35, 2.1, 0.02);
  g.add(bSnow);
  addIcicleRow(g, -0.78, 0.94, 0.06, -0.2, 0.94, 4, { len: 0.32, thick: 0.035 });
  scene.add(g);
  return g;
}

export function buildBuildings(scene) {
  const wh = buildWarehouse(scene);
  const wr = buildWaitingRoom(scene);
  const vend = buildVending(scene);
  const signs = buildSigns(scene);
  return { warehouse: wh, waitingRoom: wr, vending: vend, signs };
}
