// Copies the AI runtime out of node_modules into vendor/, so the site never runs code from another server.
// package-lock.json fixes the exact versions. Run "npm ci && npm run vendor" after changing them.
import { copyFileSync, mkdirSync } from 'node:fs';
const FILES = {
  'transformers.min.js': '@huggingface/transformers/dist/transformers.min.js',
  'transformers-LICENSE.txt': '@huggingface/transformers/LICENSE',
  'ort-wasm-simd-threaded.mjs': 'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm': 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
};
mkdirSync('vendor', { recursive: true });
for (const [name, from] of Object.entries(FILES)) copyFileSync(`node_modules/${from}`, `vendor/${name}`);
console.log(`Copied ${Object.keys(FILES).length} files into vendor/`);
