import * as THREE from 'three';
import { createCityscape } from './cityscape.js';
import { createStreetLife } from './streetlife.js';
import { loadCityAssets } from './assets.js';

const HX = 255;
const HZ = 389;
const RADIUS = 40;
export const ROAD_WIDTH = 30;
const SAMPLE_STEP = 4;

function mulberry32(a) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTrack() {
  const points = [];
  function line(x0, z0, x1, z1, name) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(2, Math.round(length / SAMPLE_STEP));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      points.push({ x: THREE.MathUtils.lerp(x0, x1, t), z: THREE.MathUtils.lerp(z0, z1, t), tx: (x1 - x0) / length, tz: (z1 - z0) / length, name });
    }
  }
  function arc(cx, cz, a0, a1, name) {
    const length = Math.abs(a1 - a0) * RADIUS;
    const count = Math.max(5, Math.round(length / SAMPLE_STEP));
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const a = THREE.MathUtils.lerp(a0, a1, t);
      points.push({ x: cx + Math.cos(a) * RADIUS, z: cz + Math.sin(a) * RADIUS, tx: -Math.sin(a), tz: Math.cos(a), name });
    }
  }
  line(-HX + RADIUS, -HZ, HX - RADIUS, -HZ, '交子大道');
  arc(HX - RADIUS, -HZ + RADIUS, -Math.PI / 2, 0, '交子大道');
  line(HX, -HZ + RADIUS, HX, HZ - RADIUS, '益州大道');
  arc(HX - RADIUS, HZ - RADIUS, 0, Math.PI / 2, '益州大道');
  line(HX - RADIUS, HZ, -HX + RADIUS, HZ, '锦城大道');
  arc(-HX + RADIUS, HZ - RADIUS, Math.PI / 2, Math.PI, '锦城大道');
  line(-HX, HZ - RADIUS, -HX, -HZ + RADIUS, '成汉南路');
  arc(-HX + RADIUS, -HZ + RADIUS, Math.PI, Math.PI * 1.5, '成汉南路');
  return points;
}

export function trackSDF(x, z) {
  const qx = Math.abs(x) - HX + RADIUS;
  const qz = Math.abs(z) - HZ + RADIUS;
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - RADIUS;
}

export function nearestTrack(x, z, previous, out) {
  const path = makeTrackCache.points;
  const n = path.length;
  const origin = Number.isFinite(previous) ? ((Math.round(previous) % n) + n) % n : 0;
  let best = Infinity;
  let bestIndex = origin;
  let bestT = 0;
  let bestX = path[origin].x;
  let bestZ = path[origin].z;
  function test(index) {
    const a = path[index];
    const b = path[(index + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq)) : 0;
    const px = a.x + dx * t, pz = a.z + dz * t;
    const distanceSq = (x - px) ** 2 + (z - pz) ** 2;
    // Prefer the current segment at the shared start/finish seam.
    if (distanceSq < best - 1e-8) {
      best = distanceSq; bestIndex = index; bestT = t; bestX = px; bestZ = pz;
    }
  }
  // Normal driving only needs nearby segments. Teleports and large resets fall
  // back to a full scan instead of snapping to the wrong side of the block.
  test(origin);
  for (let offset = 1; offset <= 18; offset++) {
    test((origin + offset) % n);
    test((origin - offset + n) % n);
  }
  if (best > 32 * 32) for (let i = 0; i < n; i++) test(i);
  const a = path[bestIndex];
  const b = path[(bestIndex + 1) % n];
  let tx = a.tx + (b.tx - a.tx) * bestT;
  let tz = a.tz + (b.tz - a.tz) * bestT;
  const length = Math.hypot(tx, tz) || 1;
  out.index = bestIndex;
  out.distance = Math.sqrt(best);
  out.progress = (bestIndex + bestT) / n;
  out.x = bestX;
  out.z = bestZ;
  out.tx = tx / length;
  out.tz = tz / length;
  out.name = bestT < .5 ? a.name : b.name;
  return out;
}
const makeTrackCache = { points: makeTrack() };

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function lightPoolTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,225,164,.40)');
    g.addColorStop(.35, 'rgba(255,213,140,.15)');
    g.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function signTexture(title, subtitle) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#123b52';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#dbe9ee';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#f2f6f5';
    ctx.font = '600 104px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, h * .46);
    ctx.font = '30px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#c8d9df';
    ctx.fillText(subtitle, w / 2, h * .80);
  });
}

function lineTube(path, offset, color, radius = .055) {
  const points = path.map((p) => new THREE.Vector3(p.x - p.tz * offset, .045, p.z + p.tx * offset));
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .12, roughness: .7 });
  return new THREE.Mesh(new THREE.TubeGeometry(curve, path.length * 2, radius, 4, true), material);
}

export async function createWorld(scene) {
  const [assets,frontage] = await Promise.all([loadCityAssets(),
    new THREE.ImageLoader().loadAsync('./textures/jiaozi-night.png').catch(()=>null)])
  assets.frontage=frontage
  const rand = mulberry32(20261204);
  const path = makeTrackCache.points;
  const world = new THREE.Group();
  scene.add(world);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0b1215, roughness: .96 }),
  );
  ground.position.y = -.06;
  ground.receiveShadow = true;
  world.add(ground);

  createCityscape(world, path, { HX, HZ, RADIUS, ROAD_WIDTH, rand, trackSDF, assets });
  world.add(lineTube(path, ROAD_WIDTH / 2 - .8, 0xd8d9d2));
  world.add(lineTube(path, -ROAD_WIDTH / 2 + .8, 0xd8d9d2));
  world.add(lineTube(path, .32, 0xe4b94f, .045));
  world.add(lineTube(path, -.32, 0xe4b94f, .045));

  const dashGeometry = new THREE.BoxGeometry(3.8, .025, .16);
  const dashMaterial = new THREE.MeshStandardMaterial({ color: 0xc9ceca, roughness: .7 });
  const dashCount = Math.ceil(path.length / 3) * 2;
  const dashes = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashCount);
  const dummy = new THREE.Object3D();
  let di = 0;
  for (let i = 0; i < path.length; i += 3) {
    const p = path[i];
    for (const offset of [-7.3, 7.3]) {
      dummy.position.set(p.x - p.tz * offset, .047, p.z + p.tx * offset);
      dummy.rotation.set(0, -Math.atan2(p.tz, p.tx), 0);
      dummy.updateMatrix();
      dashes.setMatrixAt(di++, dummy.matrix);
    }
  }
  dashes.count = di;
  world.add(dashes);

  // Chengdu-style tall roadway masts: tapered pole, inward outreach arm,
  // twin rectangular luminaires and a downward luminous face.
  const poleGeo = new THREE.CylinderGeometry(.075, .17, 11.2, 10);
  const baseGeo = new THREE.CylinderGeometry(.25, .34, .72, 10);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x657078, metalness: .88, roughness: .30 });
  const armGeo = new THREE.BoxGeometry(5.7, .13, .16);
  const headGeo = new THREE.BoxGeometry(1.32, .18, .48);
  const lensGeo = new THREE.BoxGeometry(1.10, .025, .34);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x78838a, metalness: .82, roughness: .28 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe9be, emissive: 0xffd79a, emissiveIntensity: 2.65, toneMapped: false });
  const poolGeo = new THREE.PlaneGeometry(21, 21).rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({ map: lightPoolTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .48 });
  const lightSamples = Math.ceil(path.length / 7) * 2;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lightSamples);
  const bases = new THREE.InstancedMesh(baseGeo, poleMat, lightSamples);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lightSamples);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lightSamples * 2);
  const lenses = new THREE.InstancedMesh(lensGeo, bulbMat, lightSamples * 2);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, lightSamples);
  let li = 0;
  for (let i = 0; i < path.length; i += 7) {
    const p = path[i];
    for (const side of [-1, 1]) {
      const offset = side * (ROAD_WIDTH / 2 + 3.2);
      const x = p.x - p.tz * offset;
      const z = p.z + p.tx * offset;
      const dx = side * p.tz, dz = -side * p.tx;
      const yaw = Math.atan2(side * p.tx, side * p.tz);
      dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, 5.6, z); dummy.updateMatrix(); poles.setMatrixAt(li, dummy.matrix);
      dummy.position.set(x, .36, z); dummy.updateMatrix(); bases.setMatrixAt(li, dummy.matrix);
      dummy.rotation.set(0, yaw, 0); dummy.position.set(x + dx * 2.82, 11.12, z + dz * 2.82); dummy.updateMatrix(); arms.setMatrixAt(li, dummy.matrix);
      for (let h = 0; h < 2; h++) {
        const reach = 4.25 + h * 1.28;
        dummy.position.set(x + dx * reach, 11.03, z + dz * reach); dummy.updateMatrix(); heads.setMatrixAt(li * 2 + h, dummy.matrix);
        dummy.position.y = 10.925; dummy.updateMatrix(); lenses.setMatrixAt(li * 2 + h, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0); dummy.position.set(x + dx * 4.8, .066, z + dz * 4.8); dummy.updateMatrix(); pools.setMatrixAt(li, dummy.matrix);
      li++;
    }
  }
  poles.count = bases.count = arms.count = pools.count = li;
  heads.count = lenses.count = li * 2;
  world.add(poles, bases, arms, heads, lenses, pools);
  for (let i = 0; i < 6; i++) {
    const p = path[Math.floor(i * path.length / 6)];
    const light = new THREE.PointLight(0xffd7a0, 34, 72, 1.65);
    light.position.set(p.x, 10.8, p.z);
    world.add(light);
  }

  const trunkGeo = new THREE.CylinderGeometry(.13, .18, 2.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x302b24, roughness: .9 });
  const crownGeo = new THREE.IcosahedronGeometry(1.15, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x244b39, roughness: .92 });
  const treeCount = Math.ceil(path.length / 10) * 2;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount * 3);
  let ti = 0;
  let ci = 0;
  for (let i = 0; i < path.length; i += 10) {
    const p = path[i];
    for (const side of [-1, 1]) {
      const offset = side * (ROAD_WIDTH / 2 + 9);
      const x = p.x - p.tz * offset;
      const z = p.z + p.tx * offset;
      dummy.position.set(x, 1.1, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); trunks.setMatrixAt(ti, dummy.matrix);
      const treeScale = .82 + rand() * .24;
      for (const [ox, oy, oz, scale] of [[0, 3.35, 0, 1.15], [-.72, 2.95, .22, .82], [.68, 3.02, -.28, .88]]) {
        dummy.position.set(x + ox * treeScale, oy * treeScale, z + oz * treeScale);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(scale * treeScale, scale * treeScale * .88, scale * treeScale);
        dummy.updateMatrix(); crowns.setMatrixAt(ci, dummy.matrix);
        crowns.setColorAt(ci, new THREE.Color().setHSL(.36 + rand() * .025, .30, .15 + rand() * .055));
        ci++;
      }
      ti++;
    }
  }
  trunks.count = ti;
  crowns.count = ci;
  crowns.instanceColor.needsUpdate = true;
  dummy.scale.setScalar(1);
  world.add(trunks, crowns);

  const signData = [
    { index: Math.floor(path.length * .08), title: '交子大道', sub: 'JIAOZI AVENUE' },
    { index: Math.floor(path.length * .29), title: '益州大道', sub: 'YIZHOU AVENUE' },
    { index: Math.floor(path.length * .55), title: '锦城大道', sub: 'JINCHENG AVENUE' },
    { index: Math.floor(path.length * .80), title: '成汉南路', sub: 'CHENGHAN SOUTH ROAD' },
  ];
  for (const data of signData) {
    const p = path[data.index];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: signTexture(data.title, data.sub), side: THREE.DoubleSide }));
    const nx = -p.tz;
    const nz = p.tx;
    sign.position.set(p.x + nx * 18.5, 4.5, p.z + nz * 18.5);
    sign.lookAt(p.x, 4.5, p.z);
    world.add(sign);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 4.5, 8), poleMat);
    post.position.set(sign.position.x, 2.25, sign.position.z);
    world.add(post);
  }

  const streetLife = createStreetLife(world, path, rand, assets);
  return {
    group: world,
    path,
    assets,
    traffic: streetLife.traffic,
    stats: streetLife.stats,
    sampleLife: streetLife.sample,
    updateTraffic: streetLife.update,
    presentTraffic: streetLife.present,
    nearest: (x, z, previous, out) => nearestTrack(x, z, previous, out),
  };
}
