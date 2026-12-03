// Copies the exact Three.js ESM files the app imports at runtime out of
// node_modules into vendor/, so the runtime never resolves `three` from
// node_modules or a CDN. Run with `npm run vendor:three` after bumping three.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules', 'three');
const to = join(root, 'vendor', 'three');

const files = [
  ['build/three.module.js', 'three.module.js'],
  ['build/three.core.js', 'three.core.js'],
  ['examples/jsm/controls/OrbitControls.js', 'OrbitControls.js'],
  ['LICENSE', 'LICENSE'],
];

const version = JSON.parse(await readFile(join(from, 'package.json'), 'utf8')).version;
await mkdir(to, { recursive: true });

const lines = [];
for (const [src, dest] of files) {
  await copyFile(join(from, src), join(to, dest));
  const sha = createHash('sha256').update(await readFile(join(to, dest))).digest('hex');
  lines.push(`| \`${dest}\` | \`three@${version}/${src}\` | \`${sha}\` |`);
  console.log(`${dest}  sha256=${sha}`);
}

await writeFile(
  join(root, 'vendor', 'README.md'),
  `# vendor/

Runtime dependencies that ship with the app. The application imports **only** these
files (plus its own \`src/\`); nothing is fetched from a CDN or from \`node_modules\`
at runtime. \`node_modules/\` is a build-time convenience and is never served.

## Three.js \`${version}\` — MIT License

| Vendored file | Upstream path | sha256 |
| --- | --- | --- |
${lines.join('\n')}

- **Upstream:** <https://github.com/mrdoob/three.js> (npm package \`three@${version}\`,
  published from the \`r${version.split('.')[1]}\` release line).
- **Source:** \`npm pack three@${version}\` / \`npm install three@${version}\`, copied
  verbatim by \`scripts/vendor-three.mjs\` (\`npm run vendor:three\`). No patching,
  no minification, no re-formatting: the files are byte-identical to the npm
  tarball, which the sha256 column pins.
- **License:** MIT, Copyright © 2010-2026 Three.js Authors. Full text in
  \`vendor/three/LICENSE\`; the SPDX header is preserved inside each file.
- **Why these files:** \`three.module.js\` (which imports \`three.core.js\`) is the
  WebGL2 ESM build resolved by the \`three\` alias in \`vite.config.js\`;
  \`OrbitControls.js\` is the only addon the app uses and imports \`three\` through
  the same alias. \`three.webgpu.js\`, \`three.tsl.js\` and every other addon are not
  vendored because nothing imports them.
- **Rebuild:** bump \`three\` in \`package.json\`, run \`npm install && npm run vendor:three\`.
`
);
console.log('vendor/README.md written');
