import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const carBase = 'https://raw.githubusercontent.com/jiaxiantao/3d-car-viewing/faedd29de4fd5a746dafb623211d844d0434f10e/public/models/market';
const characterBase = 'https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/gltf';
const assets = [
  { url: `${carBase}/2025_xiaomi_yu7.glb`, target: 'public/models/yu7.glb' },
  { url: `${carBase}/2024_xiaomi_su7_max.glb`, target: 'public/models/su7.glb' },
  { url: `${carBase}/2025_mercedes-benz_g-class_amg_g_63.glb`, target: 'public/models/gclass.glb' },
  { url: `${characterBase}/Michelle.glb`, target: 'public/animations/Michelle.glb' },
  { url: `${characterBase}/Soldier.glb`, target: 'public/animations/Soldier.glb' },
];

for (const asset of assets) {
  const destination = path.join(root, asset.target);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  try {
    const stat = await fs.stat(destination);
    if (stat.size > 4) {
      console.log(`已存在，跳过：${asset.target}`);
      continue;
    }
  } catch { /* Download missing assets. */ }

  console.log(`下载：${asset.target}`);
  const response = await fetch(asset.url, { headers: { 'User-Agent': 'yu7-3d-web-experience-setup' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${asset.url}`);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < 12 || data.subarray(0, 4).toString('ascii') !== 'glTF') {
    throw new Error(`下载内容不是有效 GLB：${asset.url}`);
  }
  const temporary = `${destination}.download`;
  await fs.writeFile(temporary, data);
  await fs.rename(temporary, destination);
  console.log(`完成：${(data.length / 1048576).toFixed(1)} MiB`);
}

console.log('\n第三方模型仅按原许可使用，不会被本项目的 MIT 许可证重新授权。详见 CREDITS.md。');
