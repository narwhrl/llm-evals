import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const outDir = path.resolve(arg('--outDir', '.'));
const base = arg('--base', './');

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: ['es2020'],
  legalComments: 'none',
  define: { __BASE__: JSON.stringify(base) },
});
const js = result.outputFiles[0].text;
const template = await readFile('src/page.html', 'utf8');
const html = template.replace('/*__BUNDLE__*/', () => js);
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, 'index.html'), html);
console.log(`built ${path.join(outDir, 'index.html')} (${(html.length / 1024).toFixed(0)} KiB, base=${base})`);
