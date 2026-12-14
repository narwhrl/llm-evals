import * as THREE from 'three';

export const updaters = [];
export function onUpdate(fn) { updaters.push(fn); }

// deterministic random so every visit is composed identically
let seed = 20261214;
export function rand() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function rr(a, b) { return a + (b - a) * rand(); }

// ---- toon gradient ----
const gradData = new Uint8Array([
  92, 92, 92, 255,
  168, 168, 168, 255,
  232, 232, 232, 255,
  255, 255, 255, 255,
]);
export const gradientMap = new THREE.DataTexture(gradData, 4, 1, THREE.RGBAFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

export const PAL = {
  snow: 0xeaf3fb,
  snowShade: 0xc5d8ea,
  concrete: 0x7f8994,
  concreteDark: 0x58626e,
  concreteWet: 0x424e5a,
  iron: 0x22272e,
  ironLight: 0x3a414b,
  steel: 0x84909b,
  rust: 0x9a5636,
  rustDark: 0x6d3a24,
  wood: 0x6d4c35,
  woodDark: 0x44301f,
  boat: 0xe6edf2,
  boatCream: 0xd8ddd8,
  orange: 0xf26a2e,
  yellow: 0xf2c531,
  red: 0xd64036,
  blue: 0x2c5b91,
  tarpBlue: 0x2b5d92,
  teal: 0x2e5d68,
  waterDark: 0x173c48,
  ice: 0x9fdcf0,
  warm: 0xffc768,
  warmHot: 0xffe3a0,
  green: 0x3c6b47,
  skin: 0xd9b391,
};

const toonCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && toonCache.has(key)) return toonCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap, ...opts });
  if (!opts.unique) toonCache.set(key, m);
  return m;
}
export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}
export function glowMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}

const outlineMat = new THREE.LineBasicMaterial({ color: 0x151f2c, transparent: true, opacity: 0.72 });
export function outline(mesh, threshold = 34) {
  if (!mesh.geometry) return mesh;
  const geo = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const lines = new THREE.LineSegments(geo, outlineMat);
  lines.raycast = () => {};
  mesh.add(lines);
  return mesh;
}

export function box(w, h, d, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.outline) outline(m, opts.threshold);
  return m;
}
export function cyl(rt, rb, h, mat, seg = 12, opts = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.outline) outline(m, opts.threshold);
  return m;
}
export function sph(r, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, opts.seg || 12, opts.seg2 || 9), mat);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.scale) m.scale.set(...opts.scale);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.outline) outline(m, 50);
  return m;
}
export function torus(r, tube, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, opts.seg || 18, opts.arc || Math.PI * 2), mat);
  m.castShadow = opts.cast !== false;
  if (opts.pos) m.position.set(...opts.pos);
  if (opts.rot) m.rotation.set(...opts.rot);
  return m;
}

// soft rounded snow mound
export function snowMound(w, h, d, color = PAL.snow, seedRot = true) {
  const geo = new THREE.SphereGeometry(1, 14, 9);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const n = 1 + (Math.sin(pos.getX(i) * 5.1 + pos.getZ(i) * 3.7) * 0.07);
    pos.setXYZ(i, pos.getX(i) * n, pos.getY(i), pos.getZ(i) * n);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon(color, { flatShading: false }));
  m.scale.set(w * 0.5, h * 0.5, d * 0.5);
  m.receiveShadow = true;
  m.castShadow = true;
  if (!seedRot) m.rotation.y = rand() * 6;
  return m;
}

export function snowSlab(w, h, d, color = PAL.snow) {
  const r = Math.min(w, d) * 0.16;
  const hw = w / 2, hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const bevel = Math.min(h * 0.35, 0.07);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, h - bevel * 2), bevelEnabled: true,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, toon(color));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return tex;
}

let glowTexCache = null;
export function glowTexture() {
  if (glowTexCache) return glowTexCache;
  glowTexCache = canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,230,170,1)');
    g.addColorStop(0.25, 'rgba(255,205,120,0.75)');
    g.addColorStop(0.6, 'rgba(255,180,90,0.22)');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return glowTexCache;
}
export function makeGlow(color = 0xffd28a, scale = 3, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(scale, scale, 1);
  return s;
}

// icicle row along a segment. returns group of swaying icicle groups
const icicleMat = new THREE.MeshToonMaterial({ color: 0xbfe8f6, gradientMap, transparent: true, opacity: 0.9, emissive: 0x1c3a48, emissiveIntensity: 0.35 });
export function icicle(len, radius = 0.06) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(radius, len, 5), icicleMat);
  m.rotation.x = Math.PI;
  m.position.y = -len / 2;
  m.castShadow = true;
  return m;
}
export function addIcicleRow(parent, x0, y, z0, x1, z1, count, opts = {}) {
  const baseLen = opts.len || 0.45;
  const thick = opts.thick || 0.055;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const len = baseLen * (0.45 + rand() * 0.9);
    const g = new THREE.Group();
    g.position.set(x0 + (x1 - x0) * t + rr(-0.04, 0.04), y, z0 + (z1 - z0) * t + rr(-0.04, 0.04));
    g.add(icicle(len, thick * (0.7 + rand() * 0.8)));
    parent.add(g);
    if (opts.sway !== false) {
      const ph = rand() * 6.28;
      const amp = 0.035 + rand() * 0.05;
      onUpdate((time) => {
        g.rotation.z = Math.sin(time * 1.7 + ph) * amp;
        g.rotation.x = Math.cos(time * 1.3 + ph) * amp * 0.6;
      });
    }
  }
}

// rope tube between two points with sag
export function makeRope(a, b, radius = 0.035, color = 0xc9c0a8, sag = 0.35) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.CatmullRomCurve3([a.clone(), mid, b.clone()]);
  const geo = new THREE.TubeGeometry(curve, 12, radius, 5, false);
  const mat = toon(color);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export function lerpAngle(a, b, t) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}
