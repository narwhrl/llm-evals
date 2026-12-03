import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Hud from './Hud.jsx';
import { createDrone } from './audio.js';
import { createEngine } from './engine.js';
import { QUALITY_ORDER, store } from './state.js';

export default function App() {
  const canvasRef = useRef(null);
  const droneRef = useRef(null);
  const [fatal, setFatal] = useState(null);
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const toggleAudio = useCallback(async () => {
    if (store.state.runtime.capture) return; // capture mode keeps audio off
    const on = await droneRef.current?.toggle();
    store.setRuntime({ audio: !!on });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    let engine;
    try {
      engine = createEngine(canvas);
    } catch (err) {
      setFatal(err?.message || String(err));
      return undefined;
    }
    const drone = createDrone();
    droneRef.current = drone;
    return () => {
      engine.dispose();
      drone.dispose();
      droneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range'))) return;
      if (e.shiftKey) {
        const m = /^Digit([1-4])$/.exec(e.code || '');
        if (m) {
          e.preventDefault();
          store.setPreset(Number(m[1]) - 1);
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        store.setDebug(Number(e.key));
        return;
      }
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          store.setCinematic(!store.state.cinematic.playing);
          break;
        case 'KeyH':
          store.setHud({ visible: !store.state.hud.visible });
          break;
        case 'KeyR':
          store.reset();
          break;
        case 'KeyQ': {
          const i = QUALITY_ORDER.indexOf(store.state.quality);
          store.setQuality(QUALITY_ORDER[(i + 1) % QUALITY_ORDER.length]);
          break;
        }
        case 'KeyM':
          toggleAudio();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleAudio]);

  return (
    <>
      <canvas ref={canvasRef} className="stage" aria-label="Gargantua 黑洞渲染画面" />
      <Hud onToggleAudio={toggleAudio} />
      {snap.runtime.contextLost && (
        <div className="notice" role="status">
          <strong>WebGL 上下文已丢失</strong>
          <span>渲染已暂停。浏览器恢复上下文后会自动重建渲染资源并从已保存的状态继续。</span>
        </div>
      )}
      {snap.runtime.shaderError && (
        <div className="notice error" role="alert">
          <strong>着色器编译失败</strong>
          <span>{snap.runtime.shaderError}</span>
        </div>
      )}
      {fatal && (
        <div className="notice error" role="alert">
          <strong>无法初始化 WebGL2</strong>
          <span>{fatal}</span>
        </div>
      )}
    </>
  );
}
