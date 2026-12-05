import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';

await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.simplifier': MeshoptSimplifier });
const jobs = [
  { source: 'yu7.glb', target: 'yu7-game.glb', ratio: 0.58, error: 0.001 },
  { source: 'su7.glb', target: 'su7-game.glb', ratio: 0.30, error: 0.002 },
  { source: 'gclass.glb', target: 'gclass-game.glb', ratio: 0.32, error: 0.002 },
  { source: 'Michelle.glb', target: 'Michelle-game.glb', ratio: 0.38, error: 0.0015, directory: 'animations' },
  { source: 'Soldier.glb', target: 'Soldier-game.glb', ratio: 0.38, error: 0.0015, directory: 'animations' },
];
const triangleCount = document => document.getRoot().listMeshes().reduce((total, mesh) => total + mesh.listPrimitives().reduce((sum, primitive) => {
  const indices = primitive.getIndices();
  return sum + (indices ? indices.getCount() : primitive.getAttribute('POSITION').getCount()) / 3;
}, 0), 0);

for (const job of jobs) {
  const directory = job.directory || 'models';
  const input = path.resolve('public', directory, job.source);
  const output = path.resolve('public', directory, job.target);
  const document = await io.read(input);
  const before = triangleCount(document);
  await document.transform(
    dedup(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: job.ratio, error: job.error, lockBorder: false }),
    prune(),
  );
  const after = triangleCount(document);
  await io.write(output, document);
  console.log(`${job.source}: ${Math.round(before).toLocaleString()} -> ${Math.round(after).toLocaleString()} triangles; ${(fs.statSync(output).size / 1048576).toFixed(1)} MiB -> ${job.target}`);
}
