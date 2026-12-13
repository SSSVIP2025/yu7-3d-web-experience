import { build } from 'esbuild';
import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const result = await build({
  entryPoints: [resolve(root, 'src/game/drift.js')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  legalComments: 'inline',
});
const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const shell = await readFile(resolve(root, 'src/game/shell.html'), 'utf8');
if (!shell.includes('/*__GAME_BUNDLE__*/')) throw new Error('Game shell placeholder missing');
const html = shell.replace('/*__GAME_BUNDLE__*/', () => code);
await mkdir(resolve(root, 'public'), { recursive: true });
await Promise.all([
  copyFile(resolve(root, 'src/game/district.json'),resolve(root, 'public/district.json')),
  writeFile(resolve(root, 'public/drift.html'), html),
  writeFile(resolve(root, 'drift.html'), html),
]);
console.log(`漂移游戏已生成：HTML ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB，模型作为独立资源加载。`);
