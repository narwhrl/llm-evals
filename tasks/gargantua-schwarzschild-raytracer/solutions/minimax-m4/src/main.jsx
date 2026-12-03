import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { flushPersist, loadPersisted, parseUrl, store } from './state.js';
import './styles.css';

// URL first (it wins), then the versioned persisted state, then defaults.
const url = parseUrl(window.location.search);
const persisted = loadPersisted();
store.hydrate(persisted, url);
if (url.time !== null) store.state.runtime.simTime = url.time;
if (!persisted && window.innerWidth < 820) store.setHud({ open: false });

// The state is written debounced; make sure the last edit survives a reload.
window.addEventListener('pagehide', flushPersist);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPersist();
});

createRoot(document.getElementById('root')).render(<App />);
