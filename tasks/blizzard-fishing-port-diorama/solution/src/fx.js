import * as THREE from 'three';
import {
  PAL, toon, basic, box, cyl, sph, torus, outline, snowMound,
  canvasTex, onUpdate, rand, rr, makeGlow
} from './util.js';
import { WATER_Y, HALF, QUAY_X, QUAY_Z, env as baseEnv } from './base.js';
import { propRefs } from './props.js';
import { vendingRefs } from './buildings.js';

const fxLog = [];
function logEvent(name) {
  fxLog.push({ name, t: performance.now() });
  if (typeof window !== 'undefined') window.__fxLog = fxLog;
}

export const fxRefs = {};

function addTexture(radius = 0.05) {
  return canvasTex(96, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = w * (0.26 + rand() * 0.16);
      const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(230,244,252,0.9)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(w / 2 + rr(-20, 20), h / 2 + rr(-20, 20), rr(4, 10), 0, 6.3); ctx.fill();
    }
  });
}

function softDotTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

function flakeTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 23, cy + Math.sin(a) * 23); ctx.stroke();
      const bx = cx + Math.cos(a) * 14, by = cy + Math.sin(a) * 14;
      for (const s of [-1, 1]) {
        const a2 = a + s * 0.8;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a2) * 7, by + Math.sin(a2) * 7); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.3); ctx.fill();
  });
}

function slashFlakeTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(18, 8, 48, 58);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(48, 58); ctx.stroke();
  });
}

function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 170; i++) {
    const x = rand() * 512, y = rand() * 512;
    const len = 8 + rand() * 46;
    const ang = -0.62 + rr(-0.12, 0.12);
    const op = 0.25 + rand() * 0.6;
    ctx.strokeStyle = `rgba(235,245,255,${op})`;
    ctx.lineWidth = 0.8 + rand() * 2.2;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
    if (rand() < 0.3) {
      ctx.fillStyle = `rgba(240,248,255,${op})`;
      ctx.beginPath(); ctx.arc(x, y, 1 + rand() * 2.4, 0, 6.3); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 1.8);
  return tex;
}

function buildSky(scene) {
  scene.background = new THREE.Color(0x223245);
  scene.fog = new THREE.FogExp2(0x2a3a4c, 0.0165);
  // sky dome
  const skyUniforms = {
    cTop: { value: new THREE.Color(0x162538) },
    cMid: { value: new THREE.Color(0x31455b) },
    cHorizon: { value: new THREE.Color(0x627687) },
    uFlash: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 cTop, cMid, cHorizon; uniform float uFlash; varying vec3 vPos;
      void main(){
        vec3 d = normalize(vPos);
        float h = clamp(d.y * 1.4 + 0.18, 0.0, 1.0);
        float band = floor(h * 6.0) / 6.0;
        vec3 col = mix(cHorizon, cMid, smoothstep(0.0, 0.45, band));
        col = mix(col, cTop, smoothstep(0.35, 1.0, band));
        // subtle vertical cloud streak bands
        float n = sin(d.x*5.0 + d.z*3.0)*0.5+0.5;
        col += vec3(0.02,0.025,0.03) * floor(n*4.0)/4.0;
        col = mix(col, vec3(0.82,0.9,1.0), uFlash * 0.7);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(105, 24, 16), skyMat);
  scene.add(sky);
  fxRefs.skyUniforms = skyUniforms;

  // dark moving cloud layer above
  const cloudTex = canvasTex(1024, 1024, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = rand() * w, y = rand() * h;
      const rx = 60 + rand() * 160, ry = 30 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
      const dark = rand() < 0.65;
      g.addColorStop(0, dark ? 'rgba(30,42,58,0.75)' : 'rgba(72,88,106,0.55)');
      g.addColorStop(0.55, dark ? 'rgba(38,52,70,0.5)' : 'rgba(86,102,120,0.32)');
      g.addColorStop(1, 'rgba(50,64,82,0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(rx / 100, ry / 100); ctx.translate(-x, -y);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 100, 0, 6.3); ctx.fill(); ctx.restore();
    }
  }, { repeat: [2, 2] });
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), cloudMat);
  cloudPlane.rotation.x = Math.PI / 2;
  cloudPlane.position.y = 30;
  cloudPlane.rotation.z = 0;
  scene.add(cloudPlane);
  fxRefs.cloudTex = cloudTex;
  fxRefs.cloudMat = cloudMat;
  fxRefs.cloudPlane = cloudPlane;

  // low hanging cloud puffs
  // cloud wall on horizon behind the diorama
  const wallTex = cloudTex.clone();
  wallTex.needsUpdate = true;
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.repeat.set(4, 1);
  const wallMat = new THREE.MeshBasicMaterial({ map: wallTex, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.BackSide, fog: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 26, 32, 1, true), wallMat);
  wall.position.y = 9;
  scene.add(wall);
  fxRefs.wallTex = wallTex;
  const puffMat = new THREE.MeshBasicMaterial({ color: 0x2d3f53, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  const puffs = [];
  for (let i = 0; i < 24; i++) {
    const m = snowMound(rr(5, 12), rr(1.4, 2.8), rr(4, 8), 0x2d3f53, true);
    m.material = puffMat.clone();
    m.material.transparent = true;
    m.material.opacity = rr(0.4, 0.78);
    m.material.depthWrite = false;
    m.material.fog = false;
    const a = (i / 24) * Math.PI * 2 + rr(-0.2, 0.2);
    const r = rr(30, 52);
    m.position.set(Math.cos(a) * r, rr(8, 18), Math.sin(a) * r);
    m.rotation.y = rand() * 6;
    m.castShadow = false;
    m.receiveShadow = false;
    scene.add(m);
    puffs.push({ m, a, r, speed: rr(0.012, 0.035), y: m.position.y, op: m.material.opacity });
  }
  fxRefs.cloudPuffs = puffs;
  onUpdate((t) => {
    cloudTex.offset.x = t * 0.004;
    cloudTex.offset.y = t * 0.0015;
    wallTex.offset.x = t * 0.003;
    wall.rotation.y = t * 0.012;
    cloudPlane.rotation.z = Math.sin(t * 0.05) * 0.05;
    for (const p of puffs) {
      p.a += p.speed * 0.016;
      p.m.position.x = Math.cos(p.a) * p.r;
      p.m.position.z = Math.sin(p.a) * p.r;
      p.m.position.y = p.y + Math.sin(t * 0.25 + p.a * 2) * 0.5;
    }
  });
}

function buildWaterSurface(scene) {
  const wW = HALF - QUAY_X;
  const wD = HALF - QUAY_Z;
  const cx = (QUAY_X + HALF) / 2;
  const cz = (QUAY_Z + HALF) / 2;
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uFlash: { value: 0 },
    },
  ]);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float uTime;
      varying float vWave;
      varying vec3 vWorld;
      void main(){
        vec3 p = position;
        float w = sin(p.x * 1.05 + uTime * 1.55) * 0.055
                + sin(p.y * 0.82 - uTime * 1.2) * 0.05
                + sin((p.x + p.y) * 0.55 + uTime * 2.05) * 0.032;
        p.z += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uFlash;
      varying float vWave;
      varying vec3 vWorld;
      void main(){
        float w = vWave;
        float band = floor((w + 0.16) / 0.035);
        vec3 cDeep = vec3(0.068, 0.14, 0.22);
        vec3 cIndigo = vec3(0.115, 0.165, 0.31);
        vec3 cTeal = vec3(0.07, 0.22, 0.285);
        vec3 cLight = vec3(0.14, 0.33, 0.39);
        vec3 cIce = vec3(0.86, 0.94, 0.98);
        // posterized patches
        float n1 = sin(vWorld.x * 0.9 + uTime * 0.55) * sin(vWorld.z * 0.75 - uTime * 0.4);
        float n2 = sin(vWorld.x * 2.1 - vWorld.z * 1.3 + uTime * 1.1);
        float pat = floor((n1 * 1.4 + 1.4)) + band;
        vec3 col = cDeep;
        if (mod(pat, 4.0) < 1.0) col = cIndigo;
        else if (mod(pat, 4.0) < 2.0) col = cTeal;
        else if (mod(pat, 4.0) < 3.0) col = cDeep;
        else col = cTeal;
        // sharp lighter facets
        float facet = step(0.45, fract(n2 * 0.35 + 0.5));
        col = mix(col, cLight, facet * 0.42 * step(-0.02, w));
        // crisp anime foam crests (hard posterized edges)
        float foam = smoothstep(0.094, 0.099, w) * 0.8;
        float streak = step(0.68, sin((vWorld.x * 1.9 + vWorld.z * 1.2) + uTime * 2.4) * 0.5 + 0.5) * smoothstep(0.025, 0.06, w);
        col = mix(col, cIce, clamp(foam + streak * 0.45, 0.0, 1.0));
        // lightning tint
        col = mix(col, vec3(0.7, 0.82, 0.95), uFlash * 0.45);
        gl_FragColor = vec4(col, 0.94);
        #include <fog_fragment>
      }`,
    transparent: true,
  });
  const geo = new THREE.PlaneGeometry(wW, wD, 44, 56);
  const water = new THREE.Mesh(geo, mat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(cx, WATER_Y, cz);
  water.renderOrder = 1;
  scene.add(water);
  fxRefs.waterMat = mat;
  onUpdate((t) => { uniforms.uTime.value = t; });
  return water;
}

function irregularShape(rx, rz, n = 6, jag = 0.35) {
  const s = new THREE.Shape();
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = 1 - jag * rand();
    pts.push([Math.cos(a) * rx * f, Math.sin(a) * rz * f]);
  }
  pts.forEach(([x, y], i) => i === 0 ? s.moveTo(x, y) : s.lineTo(x, y));
  s.closePath();
  return s;
}

function buildReflectionsAndIce(scene) {
  const wW = HALF - QUAY_X, wD = HALF - QUAY_Z;
  const waterRect = (x, z) => x > QUAY_X + 0.3 && x < HALF - 0.3 && z > QUAY_Z + 0.3 && z < HALF - 0.3;
  // ---- posterized reflection blocks ----
  const coldCols = [0x253663, 0x164755, 0x2e6b76, 0x9ccbd5, 0xe8f3f8, 0x1b2f58];
  const warmCols = [0xffc768, 0xffdf9b, 0xe6a95a, 0xfff0c4];
  const refl = [];
  const reflGroup = new THREE.Group();
  scene.add(reflGroup);
  // cold blocks across water
  for (let i = 0; i < 88; i++) {
    const x = rr(QUAY_X + 0.5, HALF - 0.6);
    const z = rr(QUAY_Z + 0.5, HALF - 0.6);
    const rx = rr(0.28, 1.1), rz = rr(0.22, 0.85);
    const col = coldCols[i % coldCols.length];
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: rr(0.45, 0.92), depthWrite: false });
    const geo = new THREE.ShapeGeometry(irregularShape(rx, rz, 5 + (i % 3), 0.25));
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, WATER_Y + 0.15 + (i % 4) * 0.008, z);
    m.rotation.y = rand() * 6;
    m.renderOrder = 2;
    reflGroup.add(m);
    refl.push({ m, mat, base: m.position.clone(), ph: rand() * 6, baseOp: mat.opacity, sx: 1, sz: 1, kind: 'cold' });
  }
  // warm elongated reflection strips near lights
  const warmCenters = [
    [-1.4, -3.6, 2.4, 2.6, 8], [-1.4, 9.6, 2.4, 2.6, 9], [-1.5, 6.2, 2.2, 2.2, 8],
    [9.6, 0.6, 2.0, 2.6, 7], [-1.2, 6.4, 2.0, 2.6, 7], [-1.6, 2.2, 1.8, 1.8, 5],
  ];
  for (const [cx0, cz0, radX, radZ, count] of warmCenters) {
    for (let i = 0; i < count; i++) {
      const x = cx0 + rr(-radX * 0.5, radX * 0.5);
      const z = cz0 + rr(-radZ * 0.5, radZ * 0.5);
      if (!waterRect(x, z)) continue;
      const rx = rr(0.1, 0.2), rz = rr(0.42, 1.0);
      const mat = new THREE.MeshBasicMaterial({ color: warmCols[i % warmCols.length], transparent: true, opacity: rr(0.6, 0.95), depthWrite: false });
      const geo = new THREE.ShapeGeometry(irregularShape(rx, rz, 5, 0.35));
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, WATER_Y + 0.19, z);
      m.rotation.y = rr(-0.15, 0.15);
      m.renderOrder = 3;
      reflGroup.add(m);
      refl.push({ m, mat, base: m.position.clone(), ph: rand() * 6, baseOp: mat.opacity, bx: 1, bz: 1, kind: 'warm' });
    }
  }
  onUpdate((t) => {
    for (const r of refl) {
      r.m.position.y = r.base.y + Math.sin(t * 2.1 + r.ph) * 0.022;
      if (r.kind === 'warm') {
        r.m.position.x = r.base.x + Math.sin(t * 2.6 + r.ph) * 0.09;
        r.m.scale.x = 0.65 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.4 + r.ph));
        r.m.scale.z = 0.85 + 0.25 * Math.sin(t * 1.9 + r.ph);
        r.mat.opacity = r.baseOp * (0.65 + 0.35 * Math.sin(t * 2.8 + r.ph));
      } else {
        r.m.scale.x = 0.85 + 0.2 * Math.sin(t * 1.4 + r.ph);
        r.m.scale.z = 0.85 + 0.2 * Math.cos(t * 1.1 + r.ph);
        r.mat.opacity = r.baseOp * (0.8 + 0.2 * Math.sin(t * 1.7 + r.ph));
        r.m.rotation.y = r.m.rotation.y + 0.0004;
      }
    }
  });

  // ---- floating ice floes ----
  const iceSideMat = new THREE.MeshToonMaterial({ color: 0xbfdfeb });
  const iceTopMat = new THREE.MeshToonMaterial({ color: 0xf2f9ff });
  const floes = [];
  const floePositions = [
    [-2.1, 1.9, 0.75], [-2.3, 5.6, 0.55], [-1.9, 7.4, 0.65], [-2.4, 10.2, 0.7], [-0.4, 12.0, 0.85],
    [2.6, 1.1, 0.8], [4.5, 3.9, 0.95], [3.2, 6.9, 1.0], [1.8, 9.8, 0.7], [6.4, 8.6, 0.75],
    [8.8, 4.1, 0.9], [10.8, 6.8, 0.7], [9.5, 10.9, 0.85], [5.6, 12.1, 0.7], [7.4, 0.9, 0.65],
    [2.2, -4.2, 0.75], [5.4, -2.2, 0.55], [-0.6, -4.8, 0.6], [11.8, -0.3, 0.5], [1.2, 4.6, 0.45],
    [5.8, 5.9, 0.5], [8.2, 11.8, 0.6], [0.4, 2.3, 0.4], [11.4, 9.2, 0.55],
  ];
  for (const [x, z, sc] of floePositions) {
    const g = new THREE.Group();
    const rx = rr(0.45, 0.95) * sc, rz = rr(0.45, 0.85) * sc;
    const shape = irregularShape(rx, rz, 6, 0.3);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const base = new THREE.Mesh(geo, iceSideMat);
    base.castShadow = false;
    base.receiveShadow = true;
    g.add(base);
    const top = new THREE.Mesh(new THREE.ShapeGeometry(irregularShape(rx * 0.86, rz * 0.86, 6, 0.25)), iceTopMat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.125;
    g.add(top);
    // snow cap bump
    const sn = snowMound(rx * 0.55, 0.08 * sc + 0.04, rz * 0.55, PAL.snow, true);
    sn.position.y = 0.14;
    g.add(sn);
    g.position.set(x, WATER_Y + 0.2, z);
    g.rotation.y = rand() * 6;
    scene.add(g);
    floes.push({ g, base: new THREE.Vector3(x, WATER_Y + 0.2, z), ph: rand() * 6, rot: g.rotation.y, drift: rr(0.015, 0.05), sc });
  }
  onUpdate((t) => {
    for (const f of floes) {
      f.g.position.y = f.base.y + 0.03 + Math.sin(t * 1.35 + f.ph) * 0.05;
      f.g.position.x = f.base.x + Math.sin(t * 0.22 + f.ph) * f.drift * 8;
      f.g.position.z = f.base.z + Math.cos(t * 0.17 + f.ph) * f.drift * 5;
      f.g.rotation.y = f.rot + Math.sin(t * 0.18 + f.ph) * 0.12;
      f.g.rotation.x = Math.sin(t * 1.1 + f.ph) * 0.03;
      f.g.rotation.z = Math.cos(t * 1.3 + f.ph) * 0.035;
    }
  });

  // broken ice bits near stairs and breakwater
  const bits = [];
  const bitGeo = new THREE.CircleGeometry(1, 3);
  for (let i = 0; i < 32; i++) {
    let x, z;
    if (i < 14) { x = rr(-2.8, -0.5); z = rr(2.6, 5.4); }
    else if (i < 24) { x = rr(8.4, 12.0); z = rr(-3.0, 0.5); }
    else { x = rr(QUAY_X + 0.5, HALF - 0.5); z = rr(QUAY_Z + 0.5, HALF - 0.5); }
    const m = new THREE.Mesh(bitGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xe4f3fa : 0x9fd3e0, transparent: true, opacity: 0.82, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(rr(0.06, 0.18));
    m.position.set(x, WATER_Y + 0.21, z);
    m.renderOrder = 3;
    scene.add(m);
    bits.push({ m, base: m.position.clone(), ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const b of bits) {
      b.m.position.y = b.base.y + Math.sin(t * 2.2 + b.ph) * 0.025;
      b.m.rotation.z += 0.004;
    }
  });

  // ---- shore ice ring along quay edge ----
  const shoreMat = new THREE.MeshBasicMaterial({ color: 0xc2e7f2, transparent: true, opacity: 0.55, depthWrite: false });
  // strip along x=-3 (z -7..13)
  const shapeA = new THREE.Shape();
  shapeA.moveTo(0, 0);
  for (let i = 0; i <= 20; i++) {
    const z = i / 20 * 20;
    const w = 0.55 + Math.sin(i * 1.7) * 0.28 + rand() * 0.35;
    shapeA.lineTo(w, z);
  }
  shapeA.lineTo(0, 20);
  shapeA.closePath();
  const stripA = new THREE.Mesh(new THREE.ShapeGeometry(shapeA), shoreMat);
  // map shape (x,y) -> world (x + QUAY_X, -y + 13?) easier: rotate and position manually
  // Build in world XZ using BufferGeometry from points instead
  function ribbon(x0, x1, z0, z1, edgeFn, axis) {
    // axis 'x' means edge extends +x from x0 along z; axis 'z' means edge extends +z from z0 along x
    const pos = [];
    const idx = [];
    const N = 26;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const d = 0.45 + edgeFn(u) * 0.55;
      if (axis === 'x') {
        const z = z0 + (z1 - z0) * u;
        pos.push(x0, 0, z, x0 + d, 0, z);
      } else {
        const x = x0 + (x1 - x0) * u;
        pos.push(x, 0, z0, x, 0, z0 + d);
      }
      if (i < N) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xc2e7f2, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.y = WATER_Y + 0.165;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  }
  const shoreA = ribbon(QUAY_X + 0.05, 0, QUAY_Z + 0.05, HALF - 0.1, (u) => Math.sin(u * 33) * 0.4 + Math.sin(u * 11 + 1) * 0.3 + rand() * 0.4, 'x');
  const shoreB = ribbon(QUAY_X + 0.05, HALF - 0.1, QUAY_Z + 0.05, 0, (u) => Math.sin(u * 29 + 2) * 0.4 + rand() * 0.45, 'z');
  onUpdate((t) => {
    shoreA.material.opacity = 0.48 + Math.sin(t * 0.9) * 0.08;
    shoreB.material.opacity = 0.48 + Math.sin(t * 0.9 + 1) * 0.08;
  });
  return { floes };
}

function buildSnow(scene) {
  const flakeTex = flakeTexture();
  const slashTex = slashFlakeTexture();
  const dotTex = softDotTexture();
  const layers = [];
  const configs = [
    { count: 320, size: 0.55, map: flakeTex, opacity: 0.95, speed: 0.65, wind: [1.7, -1.5, -0.75], box: [-15, 15, 0, 15, -15, 17] },
    { count: 420, size: 0.72, map: slashTex, opacity: 0.72, speed: 0.85, wind: [2.1, -1.9, -0.95], box: [-16, 16, 0, 16, -16, 18] },
    { count: 2500, size: 0.2, map: dotTex, opacity: 0.82, speed: 1.15, wind: [2.8, -2.4, -1.15], box: [-18, 18, 0, 18, -17, 19] },
    { count: 2700, size: 0.11, map: dotTex, opacity: 0.55, speed: 1.65, wind: [4.0, -3.6, -1.6], box: [-23, 23, 0, 23, -21, 23] },
  ];
  for (const cfg of configs) {
    const count = cfg.count;
    const positions = new Float32Array(count * 3);
    const data = [];
    const [x0, x1, y0, y1, z0, z1] = cfg.box;
    for (let i = 0; i < count; i++) {
      const x = rr(x0, x1), y = rr(y0, y1), z = rr(z0, z1);
      positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
      data.push({ ph: rand() * 6, sp: rr(0.7, 1.35), swirl: rr(0.1, 0.45) });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: cfg.map, size: cfg.size, sizeAttenuation: true, transparent: true,
      opacity: cfg.opacity, alphaTest: 0.05, depthWrite: false, color: 0xf2f8ff, fog: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    layers.push({ pts, geo, mat, positions, data, cfg, baseOpacity: cfg.opacity });
  }
  fxRefs.snowLayers = layers;

  // snow streaking curtains
  const curtains = [];
  const curtainSpecs = [
    [8, 5.5, 9, 0.7, 0.06], [12, 6.0, -6, 1.2, 0.055],
    [-4, 5.5, -9, 0.15, 0.05], [4, 6.5, 15, 0.95, 0.05],
  ];
  for (let i = 0; i < curtainSpecs.length; i++) {
    const [cx, cy, cz, ry, op] = curtainSpecs[i];
    const tex = streakTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide,
      color: 0xe7f1fb, fog: false, blending: THREE.NormalBlending,
    });
    const geo = new THREE.PlaneGeometry(30, 14);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(cx, cy, cz);
    m.rotation.y = ry;
    m.renderOrder = 7;
    scene.add(m);
    curtains.push({ m, mat, tex, baseOp: op, ph: rand() * 6, x0: m.position.x, speed: rr(0.35, 0.75) });
  }
  fxRefs.curtains = curtains;
  onUpdate((t, dt) => {
    // visibility gust factor
    const gust = 0.85 + 0.3 * Math.sin(t * 0.32) + 0.12 * Math.sin(t * 0.87 + 1.2);
    for (const layer of layers) {
      const arr = layer.positions;
      const [x0, x1, y0, y1, z0, z1] = layer.cfg.box;
      const w = layer.cfg.wind;
      const step = layer.cfg.speed * dt * gust;
      for (let i = 0; i < layer.data.length; i++) {
        const d = layer.data[i];
        let x = arr[i * 3] + w[0] * step * d.sp + Math.sin(t * 1.5 + d.ph) * d.swirl * dt;
        let y = arr[i * 3 + 1] + w[1] * step * d.sp;
        let z = arr[i * 3 + 2] + w[2] * step * d.sp + Math.cos(t * 1.3 + d.ph) * d.swirl * dt;
        if (y < y0) y += (y1 - y0);
        if (x > x1) x -= (x1 - x0);
        if (x < x0) x += (x1 - x0);
        if (z < z0) z += (z1 - z0);
        if (z > z1) z -= (z1 - z0);
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
      }
      layer.geo.attributes.position.needsUpdate = true;
      layer.mat.opacity = layer.baseOpacity * (0.85 + 0.15 * gust);
    }
    for (const c of curtains) {
      c.tex.offset.x -= dt * 0.28 * gust;
      c.tex.offset.y += dt * 0.42 * gust;
      c.m.position.x = c.x0 + Math.sin(t * 0.15 + c.ph) * 2.2;
      c.m.position.z += Math.sin(t * 0.12 + c.ph) * dt * 0.4;
      c.mat.opacity = c.baseOp * (0.55 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.45 + c.ph)));
    }
  });

  // low ground snow mist sprites
  const mistTex = softDotTexture();
  const mists = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, color: 0xeaf3fc, transparent: true, opacity: 0, depthWrite: false }));
    let lx, lz;
    if (i % 3 !== 0) { lx = rr(-12.2, -3.6); lz = rr(-12, 12); }
    else { lx = rr(-3.5, 12.2); lz = rr(-12.2, -7.5); }
    sp.position.set(lx, rr(0.25, 0.8), lz);
    sp.scale.set(rr(1.4, 2.8), rr(0.35, 0.65), 1);
    scene.add(sp);
    mists.push({ sp, ph: rand() * 6, baseX: lx, baseZ: lz, speed: rr(0.7, 1.5), land: true });
  }
  onUpdate((t, dt) => {
    for (const m of mists) {
      const life = (t * 0.09 + m.ph * 0.2) % 1;
      m.sp.position.x = ((m.baseX + 13 + t * m.speed) % 26) - 13;
      // keep mist over the L-shaped quay
      const x = m.sp.position.x;
      if (x > -3.2) m.sp.position.z = Math.min(-7.6, m.baseZ);
      else m.sp.position.z = m.baseZ + Math.sin(t * 0.4 + m.ph) * 0.8;
      m.sp.position.y = 0.32 + Math.sin(t * 0.6 + m.ph) * 0.16;
      m.sp.material.opacity = 0.075 * Math.sin(Math.min(1, life * 3) * Math.PI * 0.5) * (0.7 + 0.3 * Math.sin(t * 0.9 + m.ph));
    }
  });
}

function buildSplashes(scene) {
  const puffTex = addTexture();
  const splashes = [];
  const foamTex = canvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(246,252,255,0.95)';
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + rand() * 0.3;
      const r = 34 + rand() * 14;
      ctx.globalAlpha = 0.55 + rand() * 0.4;
      ctx.beginPath(); ctx.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.85, 5 + rand() * 11, 3 + rand() * 7, a, 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  function addSplashCluster(x, y, z, count, opts = {}) {
    const sprites = [];
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: puffTex, color: i % 4 === 0 ? 0xcdeaf5 : 0xf4f9fd, transparent: true, opacity: 0, depthWrite: false,
      }));
      scene.add(sp);
      sprites.push({ sp, ph: rand(), dur: rr(0.9, 1.5), vx: rr(-0.55, 0.55) + (opts.dirX || 0), vy: rr(1.0, 2.4), vz: rr(-0.55, 0.55) + (opts.dirZ || 0), sc: rr(0.45, 1.0) * (opts.scale || 1) });
    }
    // flat foam disc
    const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(x, y + 0.15, z);
    foam.renderOrder = 4;
    scene.add(foam);
    const cluster = { sprites, foam, foamMat, x, y, z, opts, scale: opts.scale || 1 };
    splashes.push(cluster);
    return cluster;
  }
  // breakwater tip & sides
  addSplashCluster(10.4, WATER_Y + 0.05, -2.0, 14, { scale: 1.15, dirZ: 0.45 });
  addSplashCluster(9.35, WATER_Y + 0.05, -3.2, 8, { scale: 0.8, dirX: -0.35 });
  addSplashCluster(11.5, WATER_Y + 0.05, -4.8, 8, { scale: 0.85, dirX: 0.35 });
  // tetrapod corners
  addSplashCluster(11.1, WATER_Y + 0.05, 11.6, 12, { scale: 1.2 });
  addSplashCluster(9.9, WATER_Y + 0.05, 12.1, 8, { scale: 0.95 });
  // stairs lowest step + quay edge
  addSplashCluster(-2.5, WATER_Y + 0.02, 3.9, 10, { scale: 0.85, dirZ: 0.2 });
  addSplashCluster(-2.9, WATER_Y + 0.02, 0.5, 6, { scale: 0.65, dirX: 0.3 });
  addSplashCluster(-2.9, WATER_Y + 0.02, 9.0, 6, { scale: 0.65, dirX: 0.3 });
  addSplashCluster(3.2, WATER_Y + 0.02, -6.7, 6, { scale: 0.65, dirZ: 0.3 });
  // distant breakwater big plumes
  for (const z of [3.6, 6.9, 10.2]) {
    addSplashCluster(12.25, WATER_Y + 0.05, z, 10, { scale: 1.7, dirX: -0.3 });
  }
  // boat wake foam rings
  const wakes = [];
  const boatSpots = [[4.1, -5.15], [9.3, -5.05], [-1.85, 0.1], [-1.85, 9.5]];
  for (const [bx, bz] of boatSpots) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xe7f3f9, transparent: true, opacity: 0.35, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.25, 22), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.set(1.5, 0.62, 1);
    ring.position.set(bx, WATER_Y + 0.21, bz);
    ring.renderOrder = 4;
    scene.add(ring);
    wakes.push({ ring, mat, ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const w of wakes) {
      w.mat.opacity = 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.3 + w.ph));
      w.ring.scale.set(1.5 + 0.08 * Math.sin(t * 1.1 + w.ph), 0.62 + 0.04 * Math.cos(t * 1.1 + w.ph), 1);
    }
    for (const c of splashes) {
      const period = c.opts.period || 2.4;
      for (const s of c.sprites) {
        const cyc = ((t / s.dur + s.ph) % 1);
        const localT = cyc * s.dur * 1.15;
        const env = Math.sin(cyc * Math.PI);
        const rise = s.vy * cyc * 0.65 - 2.2 * cyc * cyc * 0.55;
        s.sp.position.set(
          c.x + s.vx * cyc * 1.6 * c.scale,
          c.y + Math.max(0, rise) * c.scale * 1.4,
          c.z + s.vz * cyc * 1.6 * c.scale
        );
        s.sp.scale.setScalar((0.28 + env * 0.75) * s.sc * c.scale);
        s.sp.material.opacity = env * 0.9 * (cyc < 0.8 ? 1 : (1 - cyc) * 5);
        s.sp.visible = cyc < 0.92;
      }
      const fc = (t / period) % 1;
      c.foam.position.set(c.x + 0.15 * Math.sin(t * 1.7), c.y + 0.025 + 0.02 * Math.sin(t * 2), c.z + 0.15 * Math.cos(t * 1.3));
      const fs = (0.25 + fc * 0.95) * c.scale;
      c.foam.scale.setScalar(fs);
      c.foamMat.opacity = Math.sin(fc * Math.PI) * 0.7;
    }
  });
}

function buildGroundLightPools(scene) {
  const poolTex = canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,215,140,0.85)');
    g.addColorStop(0.45, 'rgba(255,195,110,0.35)');
    g.addColorStop(1, 'rgba(255,185,95,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const pools = [];
  const defs = [
    [-4.25, -5.35, 4.2, 0.32, 0xffcb78], [-4.35, 10.55, 4.2, 0.32, 0xffcb78],
    [-3.6, 6.35, 3.0, 0.3, 0xffc46a], [-7.2, 6.3, 4.0, 0.34, 0xffc46a],
    [-7.4, -2.3, 3.4, 0.22, 0xcfe8f8], [10.4, -1.6, 3.2, 0.25, 0xffcf80],
  ];
  for (const [x, z, s, op, col] of defs) {
    const mat = new THREE.MeshBasicMaterial({ map: poolTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, z > -7 && x > -7 ? 0.17 : 0.2, z);
    // place on snow: left arm x<-3, back arm z<-7; adjust y
    m.position.y = (x < -3 || z < -7) ? 0.16 : 0.19;
    scene.add(m);
    pools.push({ m, mat, op, ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const p of pools) p.mat.opacity = p.op * (0.85 + 0.15 * Math.sin(t * 1.3 + p.ph));
  });
}

export function buildFX(scene, worldGroup, refs) {
  buildSky(scene);
  buildWaterSurface(scene);
  buildReflectionsAndIce(scene);
  buildSnow(scene);
  buildSplashes(scene);
  buildGroundLightPools(scene);

  // ---------- snow puff pool for discrete events ----------
  const puffTex = addTexture();
  const puffs = [];
  for (let i = 0; i < 90; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xf4f9fd, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    sp.position.set(0, -50, 0);
    scene.add(sp);
    puffs.push({ sp, life: 0, dur: 1, vx: 0, vy: 0, vz: 0, sc0: 0.3, sc1: 0.8, grav: 2 });
  }
  let puffIdx = 0;
  function emitPuff(x, y, z, opts = {}) {
    const p = puffs[puffIdx++ % puffs.length];
    p.life = 0;
    p.dur = opts.dur || rr(0.6, 1.2);
    p.vx = opts.vx ?? rr(-0.3, 0.5);
    p.vy = opts.vy ?? rr(0.2, 0.9);
    p.vz = opts.vz ?? rr(-0.3, 0.3);
    p.sc0 = opts.sc0 ?? rr(0.12, 0.28);
    p.sc1 = opts.sc1 ?? rr(0.4, 0.9);
    p.grav = opts.grav ?? 0.5;
    p.sp.material.color.set(opts.color || 0xf4f9fd);
    p.sp.position.set(x, y, z);
    p.sp.visible = true;
  }
  fxRefs.emitPuff = emitPuff;

  // falling snow chunks (roof slides / quay collapse / trees)
  const chunkMat = toon(PAL.snow);
  const chunks = [];
  for (let i = 0; i < 26; i++) {
    const m = snowMound(rr(0.25, 0.6), rr(0.18, 0.35), rr(0.3, 0.55), PAL.snow, true);
    m.visible = false;
    scene.add(m);
    chunks.push({ m, active: false, vx: 0, vy: 0, vz: 0, t: 0, dur: 1, kind: 'snow', spin: 0 });
  }
  let chunkIdx = 0;
  function spawnChunk(x, y, z, opts = {}) {
    const c = chunks[chunkIdx++ % chunks.length];
    c.active = true;
    c.t = 0;
    c.dur = opts.dur || 1.1;
    c.vx = opts.vx ?? rr(0.4, 1.2);
    c.vy = opts.vy ?? rr(-0.4, 0.2);
    c.vz = opts.vz ?? rr(-0.3, 0.2);
    c.grav = opts.grav ?? 5.5;
    c.targetY = opts.targetY ?? 0.2;
    c.spin = opts.spin ?? rr(-2, 2);
    c.kind = opts.kind || 'snow';
    c.m.scale.setScalar(opts.scale || 1);
    c.m.position.set(x, y, z);
    c.m.visible = true;
    return c;
  }
  fxRefs.spawnChunk = spawnChunk;

  // ---------- lightning + delayed shake ----------
  const lightningLight = new THREE.AmbientLight(0xcfe4ff, 0);
  scene.add(lightningLight);
  const flashState = { next: 6.5, flashStart: -99, flashT: -1, shakeAt: -1, shakeT: -1, count: 0 };
  fxRefs.flashState = flashState;
  const baseFogColor = scene.fog.color.clone();
  const flashFogColor = new THREE.Color(0xcfe2f5);
  function baseFlicker(t) {
    // gusty lamp flicker event separate; global subtle pulse not needed
    return 0;
  }
  onUpdate((t, dt) => {
    if (t >= flashState.next) {
      flashState.next = t + rr(20, 28);
      flashState.flashStart = t;
      flashState.shakeAt = t + rr(1.2, 1.7);
      flashState.count++;
      logEvent('lightning');
    }
    let f = 0;
    if (flashState.flashStart >= 0) {
      const ft = t - flashState.flashStart;
      if (ft < 0.12) f = 1;
      else if (ft < 0.2) f = 0.22;
      else if (ft < 0.34) f = 0.9;
      else if (ft < 0.9) f = Math.exp(-(ft - 0.34) * 7) * 0.65;
      if (ft > 1.0 && flashState.flashT >= 0) flashState.flashT = -1;
      flashState.flashT = ft;
    }
    lightningLight.intensity = f * 6.5;
    fxRefs.skyUniforms.uFlash.value = f;
    if (fxRefs.waterMat) fxRefs.waterMat.uniforms.uFlash.value = f;
    scene.fog.color.copy(baseFogColor).lerp(flashFogColor, Math.min(1, f * 0.8));
    if (f > 0) {
      for (const p of fxRefs.cloudPuffs) p.m.material.opacity = Math.min(1, p.op + f * 0.4);
      fxRefs.cloudMat.opacity = 0.92;
    } else {
      for (const p of fxRefs.cloudPuffs) p.m.material.opacity = p.op;
    }
    // delayed subtle shake
    if (flashState.shakeAt > 0 && t >= flashState.shakeAt) {
      flashState.shakeAt = -1;
      flashState.shakeT = 0;
      logEvent('shake');
    }
    if (flashState.shakeT >= 0) {
      flashState.shakeT += dt;
      const st = flashState.shakeT;
      if (st > 0.55) {
        flashState.shakeT = -1;
        worldGroup.position.set(0, 0, 0);
        worldGroup.rotation.z = 0;
      } else {
        const env = (1 - st / 0.55);
        const s = Math.sin(st * 62) * env;
        worldGroup.position.y = s * 0.045;
        worldGroup.position.x = Math.sin(st * 53) * env * 0.02;
        worldGroup.rotation.z = Math.sin(st * 47) * env * 0.0035;
      }
    }
  });

  // ---------- light flicker event ----------
  const flickerState = { next: 4.5, until: -1, t0: 0, count: 0 };
  fxRefs.flickerState = flickerState;
  const lampRefs = propRefs.lamps;
  const vendRef = vendingRefs;
  const baseLampVals = lampRefs.map(l => ({
    li: l.baseIntensity, glow: l.glow.material.opacity, ring: l.glowRing.material.color.clone(), cone: l.cone.material.opacity,
  }));
  const vendBase = vendRef.light ? { li: vendRef.light.intensity, glow: vendRef.glow.material.opacity, col: vendRef.frontMat.color.clone() } : null;
  onUpdate((t) => {
    if (t >= flickerState.next) {
      flickerState.next = t + rr(12, 18);
      flickerState.until = t + 1.4;
      flickerState.t0 = t;
      flickerState.count++;
      logEvent('flicker');
    }
    if (t < flickerState.until) {
      const u = t - flickerState.t0;
      // jittery on/off pattern with 2-3 dips
      const pattern = (Math.sin(u * 31) * Math.sin(u * 17 + 0.7) > -0.05) ? 1 : 0.18;
      const on = pattern * (0.75 + 0.25 * Math.sin(u * 63));
      lampRefs.forEach((l, i) => {
        const b = baseLampVals[i];
        const affected = i < 2;
        const f = affected ? on : 1;
        l.light.intensity = b.li * f;
        l.glow.material.opacity = b.glow * f;
        l.glowRing.material.color.copy(b.ring).multiplyScalar(0.25 + 0.75 * f);
        l.cone.material.opacity = b.cone * f;
      });
      if (vendRef.light && vendBase) {
        vendRef.light.intensity = vendBase.li * on;
        vendRef.glow.material.opacity = vendBase.glow * on;
        vendRef.frontMat.color.copy(vendBase.col).multiplyScalar(0.32 + 0.68 * on);
      }
    } else if (flickerState.t0 >= 0) {
      lampRefs.forEach((l, i) => {
        const b = baseLampVals[i];
        l.light.intensity = b.li;
        l.glow.material.opacity = b.glow;
        l.glowRing.material.color.copy(b.ring);
        l.cone.material.opacity = b.cone;
      });
      if (vendRef.light && vendBase) {
        vendRef.light.intensity = vendBase.li;
        vendRef.glow.material.opacity = vendBase.glow;
        vendRef.frontMat.color.copy(vendBase.col);
      }
      flickerState.t0 = -1;
    }
  });

  // ---------- snow devil (strong gust whirl) ----------
  const devilGroup = new THREE.Group();
  const devilSprites = [];
  for (let i = 0; i < 58; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xf4faff, transparent: true, opacity: 0, depthWrite: false }));
    sp.position.set(0, 0, 0);
    devilGroup.add(sp);
    devilSprites.push({ sp, a: (i / 58) * Math.PI * 10, r: rr(0.35, 1.25), h: rr(0, 2.6), spd: rr(2.5, 4.8) });
  }
  devilGroup.visible = false;
  scene.add(devilGroup);
  const devilState = { next: 9, active: -1, dur: 4.4, count: 0, start: new THREE.Vector3(-8, 0.2, 4.5), end: new THREE.Vector3(1.5, 0.2, -2.0) };
  fxRefs.devilState = devilState;
  onUpdate((t) => {
    if (t >= devilState.next) {
      devilState.next = t + rr(18, 26);
      devilState.active = t;
      devilState.count++;
      const r = rand();
      if (r < 0.5) {
        devilState.start.set(-10, 0.2, rr(5, 10));
        devilState.end.set(-3.5, 0.2, rr(0, 6));
      } else {
        devilState.start.set(-8, 0.2, rr(-5, 0));
        devilState.end.set(rr(-3, 1), 0.2, rr(1, 6));
      }
      logEvent('snowdevil');
    }
    if (devilState.active >= 0) {
      const u = (t - devilState.active) / devilState.dur;
      if (u >= 1) {
        devilState.active = -1;
        devilGroup.visible = false;
      } else {
        devilGroup.visible = true;
        const env = Math.sin(u * Math.PI);
        devilGroup.position.lerpVectors(devilState.start, devilState.end, u);
        devilGroup.position.y = 0.2 + Math.sin(u * 5) * 0.08;
        for (const d of devilSprites) {
          const ang = d.a + t * d.spd;
          const rr0 = d.r * (0.6 + u * 0.6);
          d.sp.position.set(
            Math.cos(ang) * rr0,
            (d.h * (0.35 + u * 0.65)) * env + Math.sin(ang * 2) * 0.1,
            Math.sin(ang) * rr0
          );
          d.sp.scale.setScalar((0.38 + 0.55 * (d.h / 2.6)) * env);
          d.sp.material.opacity = 0.82 * env;
        }
      }
    }
  });

  // ---------- roof snow slides, quay collapse, tree/mast puffs ----------
  const slideState = { next: 5, count: 0 };
  const collapseState = { next: 3, count: 0 };
  onUpdate((t, dt) => {
    // chunks physics
    for (const c of chunks) {
      if (!c.active) continue;
      c.t += dt;
      c.vy -= c.grav * dt;
      c.m.position.x += c.vx * dt;
      c.m.position.y += c.vy * dt;
      c.m.position.z += c.vz * dt;
      c.m.rotation.z += c.spin * dt;
      if (c.m.position.y <= c.targetY || c.t > c.dur) {
        c.active = false;
        c.m.visible = false;
        if (c.kind === 'slide' || c.kind === 'collapse') {
          for (let i = 0; i < 6; i++) {
            emitPuff(c.m.position.x + rr(-0.2, 0.2), Math.max(0.15, c.targetY + 0.1), c.m.position.z + rr(-0.2, 0.2), {
              sc0: rr(0.15, 0.3), sc1: rr(0.5, 1.0), dur: rr(0.5, 1.0), vy: rr(0.3, 0.9),
            });
          }
        }
      }
    }
    // roof slide
    if (t >= slideState.next) {
      slideState.next = t + rr(9, 15);
      slideState.count++;
      const roofs = [refs.buildings.warehouse.roofSlidePos, refs.buildings.waitingRoom.roofSlidePos];
      const p = roofs[Math.floor(rand() * roofs.length)];
      const dirX = p.x > -8 ? 1 : -1;
      for (let i = 0; i < 4; i++) {
        spawnChunk(p.x + rr(-0.2, 0.3), p.y + rr(0, 0.15), p.z + rr(-0.6, 0.6), {
          kind: 'slide', vx: rr(0.5, 1.2), vz: rr(-0.3, 0.3), vy: rr(-0.2, 0.1), grav: 5.2,
          targetY: 0.2, dur: 1.4, scale: rr(0.7, 1.25), spin: rr(-2.5, 2.5),
        });
      }
      for (let i = 0; i < 8; i++) {
        emitPuff(p.x + rr(-0.5, 0.5), p.y + rr(0.0, 0.4), p.z + rr(-0.7, 0.7), { sc0: 0.18, sc1: rr(0.55, 1.0), dur: rr(0.8, 1.4), vx: rr(0.4, 1.2), vy: rr(0, 0.4), grav: 0.8 });
      }
      logEvent('roofslide');
    }
    // quay edge snow collapse into water
    if (t >= collapseState.next) {
      collapseState.next = t + rr(7, 12);
      collapseState.count++;
      const side = rand() < 0.5;
      let x, z;
      if (side) { x = -3.05; z = rr(-5.5, 12); }
      else { x = rr(-1.0, 12); z = -7.05; }
      const c = spawnChunk(x, 0.3, z, {
        kind: 'collapse', vx: rr(0.3, 0.9), vy: 0.1, vz: rr(-0.2, 0.4), grav: 4.6,
        targetY: WATER_Y - 0.05, dur: 1.2, scale: rr(0.75, 1.2), spin: rr(-2, 2),
      });
      // snow trail + splash
      for (let i = 0; i < 4; i++) emitPuff(x + rr(-0.2, 0.2), 0.2, z + rr(-0.2, 0.2), { sc0: 0.12, sc1: 0.4, dur: 0.8, vy: 0.2, grav: 0.5 });
      logEvent('quaycollapse');
    }
    // tree snow clumps & mast puffs
    if (rand() < dt * 0.55) {
      const tp = [[-12.0, 2.6, -9.7], [-6.9, 1.8, -11.6], [-11.7, 2.0, -12.3], [-7.6, 1.7, -9.2]][Math.floor(rand() * 4)];
      spawnChunk(tp[0] + rr(-0.4, 0.4), tp[1], tp[2] + rr(-0.4, 0.4), {
        kind: 'tree', vx: rr(0.3, 0.8), vy: -0.1, vz: rr(-0.2, 0.2), grav: 4.2, targetY: 0.6, dur: 1.2, scale: rr(0.3, 0.6), spin: rr(-3, 3),
      });
    }
    if (rand() < dt * 0.35) {
      const bp = [[4.0, 3.4, -5.15], [9.2, 3.4, -5.05], [-1.85, 2.9, 0.1], [-1.85, 2.5, 9.5]][Math.floor(rand() * 4)];
      for (let i = 0; i < 3; i++) emitPuff(bp[0] + rr(-0.2, 0.2), bp[1] + rr(-0.2, 0.2), bp[2], { sc0: 0.08, sc1: 0.35, dur: rr(0.7, 1.2), vx: rr(0.5, 1.2), vy: rr(-0.2, 0.1), grav: 0.6 });
    }
    // umbrella nudge puff when shifting
    const um = propRefs.umbrellaState;
    if (um && um.kick && um.kick > 0.92) {
      for (let i = 0; i < 4; i++) emitPuff(um.g.position.x + rr(-0.3, 0.3), 0.5 + rr(0, 0.2), um.g.position.z + rr(-0.3, 0.3), { sc0: 0.08, sc1: 0.32, dur: 0.8, vx: rr(-0.2, 0.6), vy: rr(0.1, 0.4), grav: 0.6 });
    }
    // flying gull snow shake puffs somewhat frequently while flying
    if (propRefs.gullFlyer) {
      const gl = propRefs.gullFlyer;
      if (Math.sin(t * 1.1) > 0.985) {
        emitPuff(gl.g.position.x + rr(-0.15, 0.15), gl.g.position.y + 0.1, gl.g.position.z + rr(-0.15, 0.15), { sc0: 0.06, sc1: 0.28, dur: 0.7, vx: rr(0.2, 0.8), vy: rr(-0.1, 0.2), grav: 0.8 });
      }
    }
    // update puff pool
    for (const p of puffs) {
      if (!p.sp.visible) continue;
      p.life += dt;
      const u = p.life / p.dur;
      if (u >= 1) { p.sp.visible = false; continue; }
      p.vy -= p.grav * dt;
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      p.sp.scale.setScalar(p.sc0 + (p.sc1 - p.sc0) * u);
      p.sp.material.opacity = Math.sin(u * Math.PI) * 0.75;
    }
  });

  // distant spray mist (extra large soft sprites) & snow on water base
  const mistMat = new THREE.SpriteMaterial({ map: softDotTexture(), color: 0xe9f3fb, transparent: true, opacity: 0.22, depthWrite: false });
  const distantMist = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(mistMat.clone());
    sp.position.set(12.2, 1.0, 4 + i * 2.2);
    sp.scale.set(3.6, 2.1, 1);
    scene.add(sp);
    distantMist.push({ sp, ph: rand() * 6 });
  }
  onUpdate((t) => {
    for (const d of distantMist) {
      d.sp.position.y = 0.7 + Math.sin(t * 0.8 + d.ph) * 0.45 + 0.3;
      d.sp.material.opacity = 0.1 + 0.06 * Math.sin(t * 0.9 + d.ph);
      d.sp.scale.set(3.6 + Math.sin(t * 0.6 + d.ph) * 0.5, 2.1 + Math.cos(t * 0.7 + d.ph) * 0.3, 1);
    }
  });

  // expose debug trigger for verification
  fxRefs.triggerLightning = (tNow) => {
    flashState.flashStart = tNow;
    flashState.shakeAt = tNow + rr(1.2, 1.7);
    flashState.next = Math.max(flashState.next, tNow + 12);
    flashState.count++;
    logEvent('lightning');
  };
  return fxRefs;
}
