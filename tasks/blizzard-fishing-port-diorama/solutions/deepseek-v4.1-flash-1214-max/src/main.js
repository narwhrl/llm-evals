import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { updaters } from './util.js';
import { buildBase } from './base.js';
import { buildBoats } from './boats.js';
import { buildBuildings } from './buildings.js';
import { buildProps } from './props.js';
import { buildFX } from './fx.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(23.5, 15.2, 26.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.2, 1.0, -0.4);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 7;
controls.maxDistance = 75;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = 1.52;
controls.zoomSpeed = 0.9;
controls.rotateSpeed = 0.75;
controls.update();

// lighting — cold overcast winter afternoon, dark but readable
const hemi = new THREE.HemisphereLight(0x9ab9dd, 0x27323f, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xc7dcf4, 2.0);
sun.position.set(-15, 26, 13);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
sun.shadow.camera.left = -19;
sun.shadow.camera.right = 19;
sun.shadow.camera.top = 19;
sun.shadow.camera.bottom = -19;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x6f8fbd, 0.55);
fill.position.set(18, 9, -14);
scene.add(fill);
const ambient = new THREE.AmbientLight(0x33465e, 0.65);
scene.add(ambient);

const world = new THREE.Group();
scene.add(world);

buildBase(world);
const boats = buildBoats(world);
const buildings = buildBuildings(world);
buildProps(world);
const fx = buildFX(world, world, { boats, buildings });

// subtle wind gust that drives periodic visibility changes
let elapsed = 0;
const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  for (const fn of updaters) fn(elapsed, dt);
  controls.update();
  renderer.render(scene, camera);
  window.__diorama.frame++;
}
renderer.setAnimationLoop(tick);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__diorama = {
  scene, camera, renderer, controls, world, fx, boats, buildings,
  frame: 0,
  get time() { return elapsed; },
  triggerLightning() { fx.triggerLightning(elapsed); },
  setView(x, y, z, tx = 0.2, ty = 0.4, tz = -0.4) {
    camera.position.set(x, y, z);
    controls.target.set(tx, ty, tz);
    controls.update();
  },
};
