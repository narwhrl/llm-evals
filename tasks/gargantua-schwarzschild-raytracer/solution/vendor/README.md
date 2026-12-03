# vendor/

Runtime dependencies that ship with the app. The application imports **only** these
files (plus its own `src/`); nothing is fetched from a CDN or from `node_modules`
at runtime. `node_modules/` is a build-time convenience and is never served.

## Three.js `0.187.0` — MIT License

| Vendored file | Upstream path | sha256 |
| --- | --- | --- |
| `three.module.js` | `three@0.187.0/build/three.module.js` | `104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341` |
| `three.core.js` | `three@0.187.0/build/three.core.js` | `613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578` |
| `OrbitControls.js` | `three@0.187.0/examples/jsm/controls/OrbitControls.js` | `e7fca2fe9e7670a828af9b28084669a5909445b7f36f1f26cee9bf8f2961c32c` |
| `LICENSE` | `three@0.187.0/LICENSE` | `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc` |

- **Upstream:** <https://github.com/mrdoob/three.js> (npm package `three@0.187.0`,
  published from the `r187` release line).
- **Source:** `npm pack three@0.187.0` / `npm install three@0.187.0`, copied
  verbatim by `scripts/vendor-three.mjs` (`npm run vendor:three`). No patching,
  no minification, no re-formatting: the files are byte-identical to the npm
  tarball, which the sha256 column pins.
- **License:** MIT, Copyright © 2010-2026 Three.js Authors. Full text in
  `vendor/three/LICENSE`; the SPDX header is preserved inside each file.
- **Why these files:** `three.module.js` (which imports `three.core.js`) is the
  WebGL2 ESM build resolved by the `three` alias in `vite.config.js`;
  `OrbitControls.js` is the only addon the app uses and imports `three` through
  the same alias. `three.webgpu.js`, `three.tsl.js` and every other addon are not
  vendored because nothing imports them.
- **Rebuild:** bump `three` in `package.json`, run `npm install && npm run vendor:three`.
