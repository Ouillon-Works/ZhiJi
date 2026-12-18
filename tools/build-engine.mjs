import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
// Keep both the ZIP and the web build self-contained. No third-party scripts or WASM fetches.
const licenses = [
  'node_modules/@wllama/wllama/LICENCE',
  'tools/llama-license.txt',
  'node_modules/@noble/hashes/LICENSE',
]
  .map((p) => readFileSync(p, 'utf8').trim().replaceAll('\r\n', '\n'))
  .join('\n\n');
// Chromium blocks module blob workers on opaque file: origins. Wllama's single-thread
// worker is self-contained, so use a classic worker in that edition only. Do not
// override window.Worker or require users to turn off browser security settings.
let patched = false;
const fileWorkers = {
  name: 'file-worker',
  setup(build) {
    build.onLoad({ filter: /[/\\]@wllama[/\\]wllama[/\\]esm[/\\]index\.js$/ }, ({ path }) => {
      const source = readFileSync(path, 'utf8');
      const original = 'new Worker(workerURL, { type: "module" })';
      if (source.split(original).length !== 2) throw Error('Review Wllama worker code before updating.');
      patched = true;
      return {
        contents: source.replace(
          original,
          `new Worker(workerURL, { type: location.protocol === 'file:' ? 'classic' : 'module' })`,
        ),
        loader: 'js',
      };
    });
  },
};
await build({
  plugins: [fileWorkers],
  entryPoints: ['tools/local-model.mjs'],
  bundle: true,
  format: 'iife',
  globalName: 'ZhiJiEngine',
  loader: { '.wasm': 'binary' },
  banner: { js: `/*!\n${licenses}\n*/` },
  outfile: 'docs/engine.js',
  target: 'es2022',
  minify: true,
  charset: 'utf8',
  legalComments: 'eof',
});
if (!patched) throw Error('No Wllama worker was bundled.');
