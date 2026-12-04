// Central application state: one plain mutable object plus subscribe/notify.
// The render loop reads it directly every frame; React subscribes through
// useSyncExternalStore. Everything a user can configure lives here so that
// persistence, URL overrides, reset and the window.__GARGANTUA__ API all
// operate on the same validated shape.

export const STORAGE_KEY = 'gargantua:state';
export const STATE_VERSION = 1;

/** Quality tiers. Every field changes real rendering cost. */
export const QUALITY = {
  standard: {
    label: 'Standard',
    scale: 0.62, // internal render scale relative to the capped device pixel ratio
    maxDpr: 1.25,
    maxSteps: 96, // RK4 geodesic steps per ray
    stepScale: 0.11, // adaptive step size factor
    diskSamples: 1, // samples per slab chord
    octaves: 3, // fbm octaves for disk turbulence and galaxy
    bloomMips: 4,
    bloomTaps: 4,
  },
  high: {
    label: 'High',
    scale: 0.85,
    maxDpr: 1.5,
    maxSteps: 168,
    stepScale: 0.075,
    diskSamples: 2,
    octaves: 4,
    bloomMips: 5,
    bloomTaps: 9,
  },
  cinematic: {
    label: 'Cinematic',
    scale: 1.0,
    maxDpr: 2.0,
    maxSteps: 264,
    stepScale: 0.052,
    diskSamples: 4,
    octaves: 5,
    bloomMips: 6,
    bloomTaps: 13,
  },
};
export const QUALITY_ORDER = ['standard', 'high', 'cinematic'];

/** Camera presets (angles in degrees, distance in units of r_s). */
export const PRESETS = [
  { name: 'Gargantua', blurb: '经典低倾角构图', distance: 28, azimuth: 0, pitch: 3, fov: 42 },
  { name: 'Edge-On', blurb: '贴近盘面赤道', distance: 30, azimuth: 35, pitch: 0.8, fov: 38 },
  { name: 'Polar Crown', blurb: '极向俯视吸积盘', distance: 34, azimuth: 0, pitch: 78, fov: 40 },
  { name: 'Photon Ring', blurb: '近距离广角掠视', distance: 7.5, azimuth: -20, pitch: 14, fov: 62 },
];

export const DEBUG_VIEWS = [
  { id: 0, name: '最终合成', desc: 'ACES 色调映射 + Bloom + 暗角 / 颗粒 / 色散后的成品画面。' },
  { id: 1, name: '测地线步数', desc: '每条光线消耗的 RK4 步数（相对步数预算），越亮步数越多。' },
  { id: 2, name: '视界掩码', desc: '白 = 被事件视界捕获；灰 = 逃逸光线最近点（越亮越靠近视界）；蓝 = 步数耗尽或被不透明盘面遮挡，终止状态未判定。' },
  { id: 3, name: '盘面穿越阶次', desc: '同一条光线穿越吸积盘的阶次：红 = 一次像，绿 = 二次像，蓝 = 三次像，白 = 四次及以上。' },
  { id: 4, name: '盘面交点', desc: '光线与盘面相交的位置：红 = 半径，绿 / 蓝 = 方位角。' },
  { id: 5, name: '红移 / 多普勒', desc: '盘面发射的频率比 g：蓝 = 蓝移（朝向观测者），红 = 红移（远离 + 引力红移）。' },
  { id: 6, name: '背景透镜坐标', desc: '逃逸光线渐近方向的经纬棋盘格，直接显示引力透镜的坐标映射。' },
  { id: 7, name: '星空 / 银河', desc: '仅显示被透镜映射后的程序化星空与银河，不含吸积盘。' },
  { id: 8, name: '后处理前 HDR', desc: '原始 HDR 辐亮度的 log2 亮度伪彩（-10 … +4 档）。' },
  { id: 9, name: 'Bloom 缓冲', desc: '仅显示阈值化后的 Bloom 链结果。' },
];

/** Parameter controls. `def` is the reset value; ranges are enforced on every write. */
export const PARAM_SPECS = [
  { key: 'fov', group: 'camera', label: '视场角 FOV', unit: '°', min: 20, max: 100, step: 0.5, def: 42 },
  { key: 'distance', group: 'camera', label: '相机距离', unit: ' rₛ', min: 3, max: 60, step: 0.1, def: 28 },
  { key: 'azimuth', group: 'camera', label: '相机方位角', unit: '°', min: -180, max: 180, step: 0.5, def: 0 },
  { key: 'pitch', group: 'camera', label: '相机俯仰角', unit: '°', min: -85, max: 85, step: 0.5, def: 3 },
  { key: 'timeScale', group: 'camera', label: '时间倍率', unit: '×', min: 0, max: 4, step: 0.05, def: 1 },

  { key: 'diskInner', group: 'disk', label: '盘内半径', unit: ' rₛ', min: 1.6, max: 8, step: 0.05, def: 3 },
  { key: 'diskOuter', group: 'disk', label: '盘外半径', unit: ' rₛ', min: 6, max: 30, step: 0.1, def: 12 },
  { key: 'diskHalfThickness', group: 'disk', label: '盘半厚度', unit: ' rₛ', min: 0.01, max: 0.6, step: 0.005, def: 0.06 },
  { key: 'diskTemp', group: 'disk', label: '盘温度', unit: ' K', min: 2000, max: 20000, step: 50, def: 3600 },
  { key: 'diskIntensity', group: 'disk', label: '盘发射强度', unit: '', min: 0, max: 8, step: 0.05, def: 1.2 },
  { key: 'diskOpacity', group: 'disk', label: '盘光学厚度', unit: '', min: 0.5, max: 80, step: 0.5, def: 30 },
  { key: 'orbitSpeed', group: 'disk', label: '轨道速度倍率', unit: '×', min: 0, max: 1.5, step: 0.01, def: 0.8 },
  { key: 'turbAmp', group: 'disk', label: '湍流幅度', unit: '', min: 0, max: 1, step: 0.01, def: 0.7 },
  { key: 'turbSpeed', group: 'disk', label: '盘面转速', unit: '×', min: 0, max: 4, step: 0.05, def: 1 },

  { key: 'starDensity', group: 'sky', label: '恒星密度', unit: '', min: 0, max: 1, step: 0.01, def: 0.3 },
  { key: 'starBright', group: 'sky', label: '恒星亮度', unit: '×', min: 0, max: 4, step: 0.05, def: 1.2 },
  { key: 'galaxyBright', group: 'sky', label: '银河亮度', unit: '×', min: 0, max: 3, step: 0.05, def: 0.5 },

  { key: 'bloomStrength', group: 'post', label: 'Bloom 强度', unit: '', min: 0, max: 2, step: 0.01, def: 0.6 },
  { key: 'bloomThreshold', group: 'post', label: 'Bloom 阈值', unit: '', min: 0, max: 4, step: 0.01, def: 0.85 },
  { key: 'exposure', group: 'post', label: '曝光度', unit: '×', min: 0.1, max: 4, step: 0.01, def: 1 },
  { key: 'vignette', group: 'post', label: '暗角强度', unit: '', min: 0, max: 1, step: 0.01, def: 0.35 },
  { key: 'grain', group: 'post', label: '胶片颗粒强度', unit: '', min: 0, max: 0.15, step: 0.001, def: 0.035 },
  { key: 'chroma', group: 'post', label: '色散强度', unit: '', min: 0, max: 1, step: 0.01, def: 0.35 },
];

export const PARAM_GROUPS = [
  { key: 'camera', label: '相机与时间' },
  { key: 'disk', label: '吸积盘' },
  { key: 'sky', label: '背景星空' },
  { key: 'post', label: '后处理' },
];

const SPEC_BY_KEY = Object.fromEntries(PARAM_SPECS.map((s) => [s.key, s]));
export const CAMERA_KEYS = ['fov', 'distance', 'azimuth', 'pitch'];

export function defaultParams() {
  const out = {};
  for (const s of PARAM_SPECS) out[s.key] = s.def;
  return out;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function clampParam(key, value) {
  const spec = SPEC_BY_KEY[key];
  if (!spec) return undefined;
  if (!isNum(value)) return spec.def;
  return Math.min(spec.max, Math.max(spec.min, value));
}

/** Sanitise an arbitrary object into a full parameter set. */
export function sanitizeParams(raw) {
  const out = defaultParams();
  if (raw && typeof raw === 'object') {
    for (const s of PARAM_SPECS) {
      if (s.key in raw) out[s.key] = clampParam(s.key, raw[s.key]);
    }
  }
  // The outer radius must stay outside the inner one or the disk degenerates.
  if (out.diskOuter < out.diskInner + 1) out.diskOuter = Math.min(30, out.diskInner + 1);
  return out;
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** Sanitise persisted/URL state; anything invalid falls back to the default. */
export function sanitizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base };
  if (QUALITY[raw.quality]) out.quality = raw.quality;
  if (isInt(raw.preset, 0, PRESETS.length - 1)) out.preset = raw.preset;
  if (typeof raw.manualCamera === 'boolean') out.manualCamera = raw.manualCamera;
  if (isInt(raw.debug, 0, DEBUG_VIEWS.length - 1)) out.debug = raw.debug;
  if (raw.hud && typeof raw.hud === 'object') {
    if (typeof raw.hud.visible === 'boolean') out.hud.visible = raw.hud.visible;
    if (typeof raw.hud.open === 'boolean') out.hud.open = raw.hud.open;
    if (['view', 'params', 'debug', 'help'].includes(raw.hud.tab)) out.hud.tab = raw.hud.tab;
  }
  if (raw.cinematic && typeof raw.cinematic === 'object' && typeof raw.cinematic.playing === 'boolean') {
    out.cinematic.playing = raw.cinematic.playing;
  }
  out.params = sanitizeParams(raw.params);
  return out;
}

export function defaultState() {
  return {
    quality: 'high',
    preset: 0,
    manualCamera: false, // true once the user (or a camera slider) moved off the preset
    debug: 0,
    hud: { visible: true, open: true, tab: 'view' },
    cinematic: { playing: true },
    params: defaultParams(),
  };
}

export function presetLabel(s) {
  return s.manualCamera ? '手动控制' : PRESETS[s.preset].name;
}

/** Read + validate the persisted state. Version mismatch or corruption → defaults. */
export function loadPersisted(storage = safeStorage()) {
  if (!storage) return null;
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (!text) return null;
    const parsed = JSON.parse(text);
    if (!parsed || parsed.v !== STATE_VERSION) return null;
    return sanitizeState(parsed.state);
  } catch {
    return null;
  }
}

export function savePersisted(state, storage = safeStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ v: STATE_VERSION, state: sanitizeState(state) })
    );
    return true;
  } catch {
    return false;
  }
}

function safeStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Parse the capture/automation query string. Unknown or malformed values are
 * ignored (the caller keeps the persisted/default value) — never throws.
 */
export function parseUrl(search) {
  const out = { capture: false, quality: null, preset: null, debug: null, hud: null, time: null };
  let q;
  try {
    q = new URLSearchParams(search);
  } catch {
    return out;
  }
  out.capture = q.get('capture') === '1';
  const quality = q.get('quality');
  if (quality && Object.prototype.hasOwnProperty.call(QUALITY, quality)) out.quality = quality;
  const preset = q.get('preset');
  if (preset !== null && /^\d+$/.test(preset)) {
    const n = Number(preset);
    if (isInt(n, 0, PRESETS.length - 1)) out.preset = n;
  }
  const debug = q.get('debug');
  if (debug !== null && /^\d+$/.test(debug)) {
    const n = Number(debug);
    if (isInt(n, 0, DEBUG_VIEWS.length - 1)) out.debug = n;
  }
  const hud = q.get('hud');
  if (hud === '0' || hud === '1') out.hud = hud === '1';
  const time = q.get('time');
  if (time !== null && time.trim() !== '') {
    const n = Number(time);
    if (isNum(n) && n >= 0) out.time = n;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const state = {
  ...defaultState(),
  // runtime-only fields (never persisted)
  runtime: {
    simTime: 0,
    capture: false,
    ready: false,
    contextLost: false,
    cameraEpoch: 0, // bumped whenever the camera base changes (preset, reset, manual)
    fps: 0,
    renderScale: 1,
    internalSize: [0, 0],
    steps: 0,
    audio: false,
    shaderError: null,
  },
};

const listeners = new Set();
let snapshot = makeSnapshot();
let pendingNotify = false;
let persistEnabled = true;
let persistDirty = false;
let persistTimer = 0;

function makeSnapshot() {
  return {
    ...state,
    params: { ...state.params },
    hud: { ...state.hud },
    cinematic: { ...state.cinematic },
    runtime: { ...state.runtime },
  };
}

function emit() {
  snapshot = makeSnapshot();
  for (const l of listeners) l();
}

function persist() {
  if (!persistEnabled || state.runtime.capture) return;
  // The cinematic loop updates camera parameters every frame; writing
  // localStorage at that rate is pointless. Debounce, and flush on pagehide.
  persistDirty = true;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = 0;
    if (persistDirty) {
      persistDirty = false;
      savePersisted(state);
    }
  }, 200);
}

/** Write any pending state immediately (pagehide / visibilitychange). */
export function flushPersist() {
  if (!persistDirty) return;
  persistDirty = false;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = 0;
  }
  if (persistEnabled && !state.runtime.capture) savePersisted(state);
}

export const store = {
  get state() {
    return state;
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => snapshot,

  /** Coalesced notify for high-frequency (camera-driven) updates. */
  touch() {
    pendingNotify = true;
  },
  flush() {
    if (pendingNotify) {
      pendingNotify = false;
      emit();
    }
  },

  setParams(patch, { notify = true, markManual = false } = {}) {
    let changed = false;
    for (const key of Object.keys(patch)) {
      const v = clampParam(key, patch[key]);
      if (v !== undefined && state.params[key] !== v) {
        state.params[key] = v;
        changed = true;
      }
    }
    if (state.params.diskOuter < state.params.diskInner + 1) {
      state.params.diskOuter = Math.min(30, state.params.diskInner + 1);
      changed = true;
    }
    if (markManual && CAMERA_KEYS.some((k) => k in patch)) {
      state.manualCamera = true;
      state.cinematic.playing = false;
      changed = true;
    }
    if (!changed) return;
    persist();
    if (notify) emit();
    else pendingNotify = true;
  },

  setQuality(q) {
    if (!QUALITY[q] || state.quality === q) return;
    state.quality = q;
    persist();
    emit();
  },

  setPreset(index) {
    if (!isInt(index, 0, PRESETS.length - 1)) return;
    state.preset = index;
    state.manualCamera = false;
    state.cinematic.playing = false;
    state.runtime.cameraEpoch++;
    state.params = { ...state.params, ...presetParams(index) };
    persist();
    emit();
  },

  setDebug(index) {
    if (!isInt(index, 0, DEBUG_VIEWS.length - 1) || state.debug === index) return;
    state.debug = index;
    persist();
    emit();
  },

  setHud(patch) {
    state.hud = { ...state.hud, ...patch };
    persist();
    emit();
  },

  setCinematic(playing) {
    state.cinematic.playing = !!playing;
    persist();
    emit();
  },

  setRuntime(patch, { notify = true } = {}) {
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
      if (state.runtime[k] !== v) {
        state.runtime[k] = v;
        changed = true;
      }
    }
    if (!changed) return;
    if (notify) emit();
    else pendingNotify = true;
  },

  /** Mark that the user moved the camera by hand (kills the cinematic loop). */
  markManualCamera() {
    if (state.manualCamera && !state.cinematic.playing) return;
    state.manualCamera = true;
    state.cinematic.playing = false;
    state.runtime.cameraEpoch++;
    persist();
    emit();
  },

  /** Back to factory defaults for everything that affects the image. */
  reset() {
    const fresh = defaultState();
    state.quality = fresh.quality;
    state.preset = fresh.preset;
    state.manualCamera = false;
    state.debug = fresh.debug;
    state.cinematic = fresh.cinematic;
    state.params = { ...fresh.params, ...presetParams(fresh.preset) };
    state.runtime.cameraEpoch++;
    persist();
    emit();
  },

  /** Apply persisted + URL state once, before the first frame. */
  hydrate(persisted, url) {
    // The capture contract has to give the same picture on every machine, so it
    // ignores whatever the profile has persisted and renders the defaults plus
    // the query string. Normal visits still resume the user's last state.
    const next = sanitizeState(url && url.capture ? null : persisted);
    state.quality = next.quality;
    state.preset = next.preset;
    state.manualCamera = next.manualCamera;
    state.debug = next.debug;
    state.hud = next.hud;
    state.cinematic = next.cinematic;
    state.params = next.params;
    state.runtime.capture = !!(url && url.capture);
    if (url) {
      if (url.quality) state.quality = url.quality;
      if (url.preset !== null) {
        state.preset = url.preset;
        state.manualCamera = false;
      }
      if (url.debug !== null) state.debug = url.debug;
      if (url.hud !== null) state.hud.visible = url.hud;
      if (url.capture) {
        state.cinematic.playing = false;
        persistEnabled = false;
      }
    }
    // A preset owns the camera unless the user has taken it over by hand.
    if (!state.manualCamera) state.params = { ...state.params, ...presetParams(state.preset) };
    snapshot = makeSnapshot();
  },

  /** Serialisable view of the configurable state (used by the debug API). */
  describe() {
    return {
      quality: state.quality,
      preset: state.preset,
      presetName: presetLabel(state),
      manualCamera: state.manualCamera,
      debug: state.debug,
      hud: { ...state.hud },
      cinematic: { ...state.cinematic },
      params: { ...state.params },
      time: state.runtime.simTime,
      capture: state.runtime.capture,
      ready: state.runtime.ready,
      contextLost: state.runtime.contextLost,
      renderScale: state.runtime.renderScale,
      internalSize: [...state.runtime.internalSize],
      maxSteps: QUALITY[state.quality].maxSteps,
      fps: state.runtime.fps,
      audio: state.runtime.audio,
    };
  },
};

export function presetParams(index) {
  const p = PRESETS[index];
  return { distance: p.distance, azimuth: p.azimuth, pitch: p.pitch, fov: p.fov };
}
