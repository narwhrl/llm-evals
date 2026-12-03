// Three.js engine: full-screen raytracing pass + HDR post chain, OrbitControls
// camera plumbing, quality tiers, resize/DPR, WebGL context loss recovery and
// the window.__GARGANTUA__ automation surface.

import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RAYTRACE_FRAG } from './shaders/raytrace.js';
import { BLOOM_DOWN_FRAG, BLOOM_UP_FRAG, FINAL_FRAG, FULLSCREEN_VERT } from './shaders/post.js';
import { PRESETS, QUALITY, store } from './state.js';

const rad = (deg) => (deg * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export function createEngine(canvas) {
  const state = store.state;
  const runtime = state.runtime;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass encodes sRGB itself
  renderer.toneMapping = THREE.NoToneMapping; // ACES is implemented in FINAL_FRAG
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    const msg = [
      gl.getProgramInfoLog(program) || '',
      gl.getShaderInfoLog(vs) || '',
      gl.getShaderInfoLog(fs) || '',
    ]
      .join(' | ')
      .trim();
    store.setRuntime({ shaderError: msg || 'shader link failed' });
    console.error('GARGANTUA shader error:', msg);
  };

  const gl = renderer.getContext();
  const hdrType =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;

  // ── scene: one full-screen triangle, material swapped per pass ───────────
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  const mesh = new THREE.Mesh(geometry);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);

  const materialOpts = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false };
  const rayUniforms = {
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCamPos: { value: new THREE.Vector3() },
    uCamRight: { value: new THREE.Vector3(1, 0, 0) },
    uCamUp: { value: new THREE.Vector3(0, 1, 0) },
    uCamForward: { value: new THREE.Vector3(0, 0, -1) },
    uTanHalfFov: { value: 0.4 },
    uPixelAngle: { value: 0.001 },
    uEscapeRadius: { value: 40 },
    uTime: { value: 0 },
    uMaxSteps: { value: 128 },
    uStepScale: { value: 0.08 },
    uDiskSamples: { value: 2 },
    uOctaves: { value: 4 },
    uDiskInner: { value: 3 },
    uDiskOuter: { value: 12 },
    uDiskHalfThickness: { value: 0.08 },
    uDiskTemp: { value: 6500 },
    uDiskIntensity: { value: 1.6 },
    uDiskOpacity: { value: 12 },
    uOrbitSpeed: { value: 0.65 },
    uTurbAmp: { value: 0.7 },
    uTurbSpeed: { value: 1 },
    uStarDensity: { value: 0.45 },
    uStarBright: { value: 1.2 },
    uGalaxyBright: { value: 0.7 },
    uDebug: { value: 0 },
  };
  const rayMaterial = new THREE.RawShaderMaterial({
    ...materialOpts,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: RAYTRACE_FRAG,
    uniforms: rayUniforms,
  });
  const downUniforms = {
    uSource: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uThreshold: { value: 0.9 },
    uKnee: { value: 0.35 },
    uFirst: { value: 0 },
  };
  const downMaterial = new THREE.RawShaderMaterial({
    ...materialOpts,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: BLOOM_DOWN_FRAG,
    uniforms: downUniforms,
    defines: { TAPS: 9 },
  });
  const upUniforms = {
    uLow: { value: null },
    uHigh: { value: null },
    uTexelLow: { value: new THREE.Vector2() },
    uSpread: { value: 0.65 },
  };
  const upMaterial = new THREE.RawShaderMaterial({
    ...materialOpts,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: BLOOM_UP_FRAG,
    uniforms: upUniforms,
  });
  const finalUniforms = {
    uScene: { value: null },
    uBloom: { value: null },
    uBloomStrength: { value: 0.55 },
    uExposure: { value: 1 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.035 },
    uChroma: { value: 0.35 },
    uTime: { value: 0 },
    uDebug: { value: 0 },
  };
  const finalMaterial = new THREE.RawShaderMaterial({
    ...materialOpts,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: FINAL_FRAG,
    uniforms: finalUniforms,
  });

  // ── camera: OrbitControls drives it, the shader only reads its basis ─────
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 1000);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.9;
  controls.minDistance = 3;
  controls.maxDistance = 60;
  controls.minPolarAngle = rad(5); // matches the ±85° pitch range
  controls.maxPolarAngle = rad(175);
  controls.target.set(0, 0, 0);

  let dragging = false;
  const onControlStart = () => {
    dragging = true;
    store.markManualCamera();
  };
  const onControlEnd = () => {
    dragging = false;
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('end', onControlEnd);

  // ── render targets ───────────────────────────────────────────────────────
  let targets = null;
  let targetKey = '';
  let appliedQuality = '';
  let dynScale = 1;
  let slowFrames = 0;
  let contextLost = false;
  let disposed = false;
  let rafId = 0;
  let lastNow = 0;
  let loopT = 0;
  let loopBase = null;
  let lastEpoch = runtime.cameraEpoch;
  let frameCount = 0;
  let fpsClock = 0;
  let fpsFrames = 0;
  let lastFlush = 0;
  const bufSize = new THREE.Vector2();

  const targetOpts = {
    type: hdrType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  };

  function disposeTargets() {
    if (!targets) return;
    targets.scene.dispose();
    for (const t of targets.down) t.dispose();
    for (const t of targets.up) t.dispose();
    targets = null;
    targetKey = '';
  }

  function buildTargets(w, h, mips) {
    disposeTargets();
    const sceneT = new THREE.WebGLRenderTarget(w, h, targetOpts);
    const down = [];
    const up = [];
    let mw = w;
    let mh = h;
    for (let i = 0; i < mips; i++) {
      mw = Math.max(2, Math.floor(mw / 2));
      mh = Math.max(2, Math.floor(mh / 2));
      down.push(new THREE.WebGLRenderTarget(mw, mh, targetOpts));
      if (i < mips - 1) up.push(new THREE.WebGLRenderTarget(mw, mh, targetOpts));
    }
    targets = { scene: sceneT, down, up, width: w, height: h, mips };
    targetKey = `${w}x${h}x${mips}`;
  }

  function applyQuality() {
    const tier = QUALITY[state.quality];
    appliedQuality = state.quality;
    dynScale = 1;
    slowFrames = 0;
    if (downMaterial.defines.TAPS !== tier.bloomTaps) {
      downMaterial.defines.TAPS = tier.bloomTaps;
      downMaterial.needsUpdate = true;
    }
    targetKey = ''; // force a target rebuild for the new mip count
  }

  function resize(force = false) {
    const tier = QUALITY[state.quality];
    const cssW = Math.max(1, canvas.clientWidth);
    const cssH = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, tier.maxDpr);
    if (force || canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(cssW, cssH, false);
    }
    renderer.getDrawingBufferSize(bufSize);
    const scale = tier.scale * dynScale;
    const w = Math.max(8, Math.round(bufSize.x * scale));
    const h = Math.max(8, Math.round(bufSize.y * scale));
    const key = `${w}x${h}x${tier.bloomMips}`;
    if (key !== targetKey) buildTargets(w, h, tier.bloomMips);
    camera.aspect = cssW / cssH;
    camera.updateProjectionMatrix();
    return scale;
  }

  function applyCameraFromParams() {
    const p = state.params;
    const d = p.distance;
    const az = rad(p.azimuth);
    const pt = rad(p.pitch);
    camera.position.set(d * Math.cos(pt) * Math.sin(az), d * Math.sin(pt), d * Math.cos(pt) * Math.cos(az));
    if (camera.fov !== p.fov) camera.fov = p.fov;
    camera.updateProjectionMatrix();
    controls.update();
  }

  function syncParamsFromCamera() {
    const p = camera.position;
    const dist = p.length();
    if (dist < 1e-6) return;
    store.setParams(
      {
        distance: dist,
        pitch: deg(Math.asin(clamp(p.y / dist, -1, 1))),
        azimuth: deg(Math.atan2(p.x, p.z)),
      },
      { notify: false }
    );
  }

  // The camera and the camera parameters are two views of one state. Each frame
  // we decide which side moved: parameters changed (slider, preset, cinematic
  // loop) → push them into the camera; camera moved (OrbitControls drag, wheel,
  // pinch) → pull them back into the parameters.
  const lastParams = { fov: 0, distance: 0, azimuth: 0, pitch: 0 };
  const lastCam = new THREE.Vector3();

  function syncCameraAndParams() {
    const p = state.params;
    const paramsChanged =
      p.fov !== lastParams.fov ||
      p.distance !== lastParams.distance ||
      p.azimuth !== lastParams.azimuth ||
      p.pitch !== lastParams.pitch;
    const camMoved = camera.position.distanceToSquared(lastCam) > 1e-12;
    if (paramsChanged && !dragging) applyCameraFromParams();
    else if (camMoved) syncParamsFromCamera();
    lastParams.fov = p.fov;
    lastParams.distance = p.distance;
    lastParams.azimuth = p.azimuth;
    lastParams.pitch = p.pitch;
    lastCam.copy(camera.position);
  }

  function updateUniforms() {
    const p = state.params;
    const tier = QUALITY[state.quality];
    const u = rayUniforms;
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    u.uCamPos.value.copy(camera.position);
    u.uCamRight.value.set(e[0], e[1], e[2]);
    u.uCamUp.value.set(e[4], e[5], e[6]);
    u.uCamForward.value.set(-e[8], -e[9], -e[10]);
    const tanHalfFov = Math.tan(rad(camera.fov) * 0.5);
    // Portrait viewports keep their horizontal coverage: the vertical field of
    // view widens so the disk is not cropped on a phone. Identity for
    // aspect ≥ 1 (the FOV control is then the literal vertical FOV).
    const aspect = targets.width / targets.height;
    const tanHalf = tanHalfFov * Math.max(1, 1 / aspect);
    u.uTanHalfFov.value = tanHalf;
    u.uResolution.value.set(targets.width, targets.height);
    u.uPixelAngle.value = (2 * tanHalf) / targets.height;
    u.uEscapeRadius.value = Math.max(40, camera.position.length() * 2);
    u.uTime.value = runtime.simTime;
    u.uMaxSteps.value = tier.maxSteps;
    u.uStepScale.value = tier.stepScale;
    u.uDiskSamples.value = tier.diskSamples;
    u.uOctaves.value = tier.octaves;
    u.uDiskInner.value = p.diskInner;
    u.uDiskOuter.value = Math.max(p.diskOuter, p.diskInner + 1);
    u.uDiskHalfThickness.value = p.diskHalfThickness;
    u.uDiskTemp.value = p.diskTemp;
    u.uDiskIntensity.value = p.diskIntensity;
    u.uDiskOpacity.value = p.diskOpacity;
    u.uOrbitSpeed.value = p.orbitSpeed;
    u.uTurbAmp.value = p.turbAmp;
    u.uTurbSpeed.value = p.turbSpeed;
    u.uStarDensity.value = p.starDensity;
    u.uStarBright.value = p.starBright;
    u.uGalaxyBright.value = p.galaxyBright;
    u.uDebug.value = state.debug;

    downUniforms.uThreshold.value = p.bloomThreshold;
    finalUniforms.uBloomStrength.value = p.bloomStrength;
    finalUniforms.uExposure.value = p.exposure;
    finalUniforms.uVignette.value = p.vignette;
    finalUniforms.uGrain.value = p.grain;
    finalUniforms.uChroma.value = p.chroma;
    finalUniforms.uTime.value = runtime.simTime;
    finalUniforms.uDebug.value = state.debug;
  }

  function drawPass(material, target) {
    mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  function render() {
    // 1. per-pixel Schwarzschild integration → HDR radiance
    drawPass(rayMaterial, targets.scene);

    // 2. bloom: threshold + downsample chain, then progressive upsample
    const { down, up } = targets;
    let source = targets.scene;
    for (let i = 0; i < down.length; i++) {
      downUniforms.uSource.value = source.texture;
      downUniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      downUniforms.uFirst.value = i === 0 ? 1 : 0;
      drawPass(downMaterial, down[i]);
      source = down[i];
    }
    for (let i = up.length - 1; i >= 0; i--) {
      const low = i === up.length - 1 ? down[down.length - 1] : up[i + 1];
      upUniforms.uLow.value = low.texture;
      upUniforms.uHigh.value = down[i].texture;
      upUniforms.uTexelLow.value.set(1 / low.width, 1 / low.height);
      drawPass(upMaterial, up[i]);
    }

    // 3. composite to the canvas
    finalUniforms.uScene.value = targets.scene.texture;
    finalUniforms.uBloom.value = up[0].texture;
    drawPass(finalMaterial, null);
  }

  function stepCinematic(dt) {
    if (!state.cinematic.playing || runtime.capture) return;
    if (!loopBase) {
      const p = state.params;
      loopBase = { azimuth: p.azimuth, pitch: p.pitch, distance: p.distance };
    }
    loopT += dt;
    const az = loopBase.azimuth + loopT * 5.0; // deg / s
    const pitch = clamp(loopBase.pitch + 3.0 * Math.sin(loopT * 0.21), -85, 85);
    const distance = clamp(loopBase.distance * (1 + 0.05 * Math.sin(loopT * 0.13)), 3, 60);
    store.setParams({ azimuth: wrap180(az), pitch, distance }, { notify: false });
  }

  function markReady() {
    if (runtime.ready || runtime.shaderError) return;
    if (gl.isContextLost()) return;
    store.setRuntime({ ready: true });
    document.documentElement.dataset.gargantuaReady = 'true';
  }

  function frame(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(frame);
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (contextLost) return;

    if (state.quality !== appliedQuality) applyQuality();
    // A preset / reset / manual takeover re-bases the cinematic loop on the
    // camera it was handed, instead of continuing from the old orbit.
    if (runtime.cameraEpoch !== lastEpoch) {
      lastEpoch = runtime.cameraEpoch;
      loopBase = null;
      loopT = 0;
    }
    if (!state.cinematic.playing) loopBase = null;
    stepCinematic(dt);

    if (!runtime.capture) {
      runtime.simTime = (runtime.simTime + dt * state.params.timeScale) % 2048;
    }

    controls.update();
    syncCameraAndParams();

    const scale = resize();
    updateUniforms();
    render();
    frameCount++;

    // frame-time safety net: only ever lowers the internal resolution.
    if (!runtime.capture && frameCount > 8) {
      if (dt > 0.045) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames > 24 && dynScale > 0.45) {
        dynScale = Math.max(0.45, dynScale * 0.8);
        slowFrames = 0;
      }
    }

    fpsClock += dt;
    fpsFrames++;
    if (fpsClock >= 0.5) {
      store.setRuntime({ fps: Math.round(fpsFrames / fpsClock) }, { notify: false });
      fpsClock = 0;
      fpsFrames = 0;
    }
    store.setRuntime(
      {
        renderScale: Number((scale * 1).toFixed(3)),
        internalSize: [targets.width, targets.height],
        steps: QUALITY[state.quality].maxSteps,
      },
      { notify: false }
    );
    if (now - lastFlush > 150) {
      lastFlush = now;
      store.flush();
    }

    if (frameCount === 1) markReady();
  }

  // ── WebGL context loss / restore ─────────────────────────────────────────
  function onContextLost(event) {
    event.preventDefault();
    contextLost = true;
    store.setRuntime({ contextLost: true });
  }
  function onContextRestored() {
    // Rebuild every GPU resource we own, then resume from the persisted state.
    disposeTargets();
    for (const m of [rayMaterial, downMaterial, upMaterial, finalMaterial]) m.needsUpdate = true;
    resize(true);
    contextLost = false;
    lastNow = 0;
    store.setRuntime({ contextLost: false });
  }
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // ── boot ─────────────────────────────────────────────────────────────────
  applyQuality();
  applyCameraFromParams();
  Object.assign(lastParams, {
    fov: state.params.fov,
    distance: state.params.distance,
    azimuth: state.params.azimuth,
    pitch: state.params.pitch,
  });
  lastCam.copy(camera.position);
  resize(true);
  updateUniforms();
  renderer.compile(scene, camera);

  const api = {
    get ready() {
      return runtime.ready;
    },
    getState() {
      return Object.freeze(store.describe());
    },
    setQuality(level) {
      if (!QUALITY[level]) return reject(`quality must be one of ${Object.keys(QUALITY).join(', ')}`);
      store.setQuality(level);
      return accept();
    },
    setPreset(index) {
      if (!Number.isInteger(index) || index < 0 || index >= PRESETS.length) {
        return reject(`preset must be an integer 0–${PRESETS.length - 1}`);
      }
      store.setPreset(index);
      return accept();
    },
    setDebug(index) {
      if (!Number.isInteger(index) || index < 0 || index > 9) {
        return reject('debug must be an integer 0–9');
      }
      store.setDebug(index);
      return accept();
    },
    setTime(seconds) {
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
        return reject('time must be a finite number ≥ 0');
      }
      runtime.simTime = seconds % 2048;
      store.touch();
      return accept();
    },
    get contextLost() {
      return contextLost;
    },
    getRendererInfo() {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        webgl2: renderer.capabilities.isWebGL2,
        renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        hdrTarget: hdrType === THREE.HalfFloatType ? 'half-float' : 'unsigned-byte',
        loseContext: !!gl.getExtension('WEBGL_lose_context'),
      };
    },
  };
  function accept() {
    return { ok: true, state: store.describe() };
  }
  function reject(error) {
    return { ok: false, error, state: store.describe() };
  }
  Object.freeze(api);
  window.__GARGANTUA__ = api;

  rafId = requestAnimationFrame(frame);

  return {
    api,
    controls,
    camera,
    renderer,
    setSimTime(seconds) {
      runtime.simTime = seconds % 2048;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      disposeTargets();
      geometry.dispose();
      for (const m of [rayMaterial, downMaterial, upMaterial, finalMaterial]) m.dispose();
      renderer.dispose();
      if (window.__GARGANTUA__ === api) delete window.__GARGANTUA__;
      delete document.documentElement.dataset.gargantuaReady;
    },
  };
}
