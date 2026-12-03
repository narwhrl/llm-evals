import { useSyncExternalStore } from 'react';
import {
  DEBUG_VIEWS,
  PARAM_GROUPS,
  PARAM_SPECS,
  PRESETS,
  QUALITY,
  QUALITY_ORDER,
  presetLabel,
  store,
} from './state.js';

const TABS = [
  { key: 'view', label: '视角' },
  { key: 'params', label: '参数' },
  { key: 'debug', label: '调试' },
  { key: 'help', label: '帮助' },
];

const SHORTCUTS = [
  ['0 – 9', '切换调试视图（0 = 最终合成）'],
  ['Shift + 1 – 4', '切换四个视角预设'],
  ['Space', '播放 / 暂停电影镜头循环'],
  ['H', '显示 / 隐藏 HUD'],
  ['R', '重置全部参数与视角'],
  ['Q', '切换质量档 Standard → High → Cinematic'],
  ['M', '开关程序化氛围音'],
  ['拖拽 / 滚轮 / 触摸', 'OrbitControls 环绕与缩放（自动暂停镜头循环）'],
];

function decimals(step) {
  const s = String(step);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
}

function Slider({ spec, value }) {
  const digits = decimals(spec.step);
  return (
    <label className="ctl">
      <span className="ctl-row">
        <span className="ctl-name">{spec.label}</span>
        <span className="ctl-val">
          {value.toFixed(digits)}
          {spec.unit}
        </span>
      </span>
      <input
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(e) => store.setParams({ [spec.key]: Number(e.target.value) }, { markManual: true })}
      />
    </label>
  );
}

function ViewTab({ snap, onToggleAudio }) {
  const tier = QUALITY[snap.quality];
  return (
    <div className="stack">
      <section>
        <h3>
          视角预设 <kbd>Shift+1</kbd>–<kbd>Shift+4</kbd>
        </h3>
        <div className="grid2">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className={`card${snap.preset === i && !snap.manualCamera ? ' on' : ''}`}
              onClick={() => store.setPreset(i)}
            >
              <span className="card-title">
                {i + 1} · {p.name}
              </span>
              <span className="card-sub">{p.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>
          电影镜头 <kbd>Space</kbd>
        </h3>
        <button type="button" className="wide" onClick={() => store.setCinematic(!snap.cinematic.playing)}>
          {snap.cinematic.playing ? '暂停镜头循环' : '播放镜头循环'}
        </button>
        <p className="hint">拖拽、滚轮、触摸或调节相机滑块会立即接管相机并暂停循环，不会自动恢复。</p>
      </section>

      <section>
        <h3>
          质量档 <kbd>Q</kbd>
        </h3>
        <div className="row3">
          {QUALITY_ORDER.map((q) => (
            <button
              key={q}
              type="button"
              className={snap.quality === q ? 'on' : ''}
              onClick={() => store.setQuality(q)}
            >
              {QUALITY[q].label}
            </button>
          ))}
        </div>
        <p className="hint">
          渲染比例 {Math.round(tier.scale * 100)}% · 测地线步数 {tier.maxSteps} · 盘面采样 {tier.diskSamples} · 湍流倍频{' '}
          {tier.octaves} · Bloom {tier.bloomMips} 级 / {tier.bloomTaps} 抽头
        </p>
      </section>

      <section>
        <h3>其他</h3>
        <div className="row2">
          <button type="button" onClick={() => store.reset()}>
            重置全部 <kbd>R</kbd>
          </button>
          <button type="button" onClick={onToggleAudio} disabled={snap.runtime.capture}>
            {snap.runtime.audio ? '关闭氛围音' : '开启氛围音'} <kbd>M</kbd>
          </button>
        </div>
      </section>
    </div>
  );
}

function ParamsTab({ params }) {
  return (
    <div className="stack">
      {PARAM_GROUPS.map((g) => (
        <section key={g.key}>
          <h3>{g.label}</h3>
          {PARAM_SPECS.filter((s) => s.group === g.key).map((s) => (
            <Slider key={s.key} spec={s} value={params[s.key]} />
          ))}
        </section>
      ))}
    </div>
  );
}

function DebugTab({ debug }) {
  const view = DEBUG_VIEWS[debug];
  return (
    <div className="stack">
      <section>
        <h3>
          调试视图 <kbd>0</kbd>–<kbd>9</kbd>
        </h3>
        <div className="debug-list">
          {DEBUG_VIEWS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={debug === d.id ? 'on' : ''}
              onClick={() => store.setDebug(d.id)}
            >
              <span className="num">{d.id}</span>
              <span>{d.name}</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>
          当前 {view.id} · {view.name}
        </h3>
        <p className="hint">{view.desc}</p>
      </section>
    </div>
  );
}

function HelpTab() {
  return (
    <div className="stack">
      <section>
        <h3>快捷键</h3>
        <dl className="keys">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3>自动化</h3>
        <p className="hint">
          同源 URL 参数：<code>?capture=1&amp;quality=high&amp;preset=0&amp;debug=0&amp;time=12.5&amp;hud=0</code>
          。就绪后 <code>document.documentElement.dataset.gargantuaReady = "true"</code>，并暴露{' '}
          <code>window.__GARGANTUA__</code>。
        </p>
      </section>
    </div>
  );
}

export default function Hud({ onToggleAudio }) {
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot);
  if (!snap.hud.visible) return null;
  const { hud, runtime } = snap;
  const tier = QUALITY[snap.quality];
  const open = hud.open;

  return (
    <aside className={`hud${open ? ' open' : ' closed'}`} aria-label="GARGANTUA 控制面板">
      <header className="hud-head">
        <div className="brand">
          <span className="title">GARGANTUA</span>
          <span className="sub">Schwarzschild 射线追踪</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => store.setHud({ open: !open })}
          aria-expanded={open}
          title={open ? '折叠面板' : '展开面板'}
        >
          {open ? '收起' : '展开'}
        </button>
      </header>

      <div className="badges">
        <span className="badge">质量 {tier.label}</span>
        <span className="badge">
          调试 {snap.debug} · {DEBUG_VIEWS[snap.debug].name}
        </span>
        <span className="badge">{presetLabel(snap)}</span>
        <span className={`badge${snap.cinematic.playing ? ' live' : ''}`}>
          {snap.cinematic.playing ? '镜头播放中' : '镜头已暂停'}
        </span>
      </div>

      {!open && (
        <p className="collapsed-hint">拖拽环绕 · 滚轮缩放 · Space 镜头 · 0–9 调试 · H 隐藏</p>
      )}

      {open && (
        <>
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={hud.tab === t.key}
                className={hud.tab === t.key ? 'on' : ''}
                onClick={() => store.setHud({ tab: t.key })}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="panel" role="tabpanel">
            {hud.tab === 'view' && <ViewTab snap={snap} onToggleAudio={onToggleAudio} />}
            {hud.tab === 'params' && <ParamsTab params={snap.params} />}
            {hud.tab === 'debug' && <DebugTab debug={snap.debug} />}
            {hud.tab === 'help' && <HelpTab />}
          </div>
        </>
      )}

      <footer className="hud-foot">
        <span>{runtime.fps} FPS</span>
        <span>
          {runtime.internalSize[0]}×{runtime.internalSize[1]}
        </span>
        <span>步数 {tier.maxSteps}</span>
        {runtime.capture && <span className="cap">capture</span>}
      </footer>
    </aside>
  );
}
