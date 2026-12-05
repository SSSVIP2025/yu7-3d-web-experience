import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const textureLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
let promise;

function assetUrl(path) {
  return new URL(`./${path}`, window.location.href).href;
}

async function loadTexture(path, color = false) {
  const map = await textureLoader.loadAsync(assetUrl(path));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function repeated(maps, x, y = x) {
  const result = {};
  for (const [key, source] of Object.entries(maps)) {
    if (!source) continue;
    const map = source.clone();
    map.needsUpdate = true;
    map.repeat.set(x, y);
    result[key] = map;
  }
  return result;
}

export function loadCityAssets() {
  if (!promise) {
    promise = (async () => {
      const [asphaltColor, asphaltNormal, asphaltRoughness, pavementColor, pavementNormal, pavementRoughness,
        facadeColor, facadeNormal, facadeRoughness, facadeEmission, su7, gclass, michelle, soldier] = await Promise.all([
        loadTexture('textures/asphalt/color.jpg', true),
        loadTexture('textures/asphalt/normal.jpg'),
        loadTexture('textures/asphalt/roughness.jpg'),
        loadTexture('textures/pavement/color.jpg', true),
        loadTexture('textures/pavement/normal.jpg'),
        loadTexture('textures/pavement/roughness.jpg'),
        loadTexture('textures/facade/Facade017_1K-JPG_Color.jpg', true),
        loadTexture('textures/facade/Facade017_1K-JPG_NormalGL.jpg'),
        loadTexture('textures/facade/Facade017_1K-JPG_Roughness.jpg'),
        loadTexture('textures/facade/Facade017_1K-JPG_Emission.jpg', true),
        gltfLoader.loadAsync(assetUrl('models/su7-game.glb')),
        gltfLoader.loadAsync(assetUrl('models/gclass-game.glb')),
        gltfLoader.loadAsync(assetUrl('animations/Michelle-game.glb')),
        gltfLoader.loadAsync(assetUrl('animations/Soldier-game.glb')),
      ]);
      const walk = soldier.animations.find((clip) => clip.name === 'Walk');
      const idle = soldier.animations.find((clip) => clip.name === 'Idle');
      return {
        asphalt: repeated({ map: asphaltColor, normalMap: asphaltNormal, roughnessMap: asphaltRoughness }, 0.075),
        pavement: repeated({ map: pavementColor, normalMap: pavementNormal, roughnessMap: pavementRoughness }, 0.18),
        facade: { map: facadeColor, normalMap: facadeNormal, roughnessMap: facadeRoughness, emissiveMap: facadeEmission },
        vehicles: { su7: su7.scene, gclass: gclass.scene },
        people: { michelle: michelle.scene, soldier: soldier.scene, walk, idle },
      };
    })().catch((error) => {
      promise = null;
      throw error;
    });
  }
  return promise;
}

function cloneMaterials(object) {
  const cache = new Map();
  object.traverse((child) => {
    if (!child.isMesh) return;
    const cloneMaterial = (material) => {
      if (!cache.has(material.uuid)) cache.set(material.uuid, material.clone());
      return cache.get(material.uuid);
    };
    child.material = Array.isArray(child.material) ? child.material.map(cloneMaterial) : cloneMaterial(child.material);
  });
}

const headlightMaterial = new THREE.MeshStandardMaterial({ color: 0xe7f3ff, emissive: 0xcfeaff, emissiveIntensity: 3.2, roughness: 0.18, toneMapped: false });
const tailMaterial = new THREE.MeshStandardMaterial({ color: 0xff253c, emissive: 0xff102c, emissiveIntensity: 2.8, roughness: 0.24, toneMapped: false });

// Vehicle GLBs use different authoring axes. Normalize their real mesh, then
// merge static pieces by material so a detailed traffic car is not 300 draws.
export function createVehicleInstance(source, { paint = 0x73818d, length = 4.85, detail = 'traffic' } = {}) {
  const model = source.clone(true);
  cloneMaterials(model);
  model.updateMatrixWorld(true);
  const rawBounds = new THREE.Box3().setFromObject(model);
  const rawSize = rawBounds.getSize(new THREE.Vector3());
  const longAxis = rawSize.x >= rawSize.z ? 'x' : 'z';
  // These market vehicles are authored front towards negative X. If the long
  // axis is Z, rotate that authoring front into -X before normalizing.
  model.rotation.y = longAxis === 'z' ? -Math.PI / 2 : 0;
  model.updateMatrixWorld(true);
  const rotated = new THREE.Box3().setFromObject(model);
  const size = rotated.getSize(new THREE.Vector3());
  model.scale.multiplyScalar(length / Math.max(size.x, size.z));
  model.updateMatrixWorld(true);
  const scaled = new THREE.Box3().setFromObject(model);
  const center = scaled.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(center.x, scaled.min.y, center.z));
  const root = new THREE.Group();
  root.add(model);
  root.name = detail === 'rival' ? '城市赛对手车' : '高精度社会车辆';
  root.updateMatrixWorld(true);

  const paints = [];
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = false;
    child.receiveShadow = true;
    child.frustumCulled = true;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      const name = material.name.toLowerCase();
      if (name.includes('carpaint')) {
        material.color.set(paint);
        material.metalness = 0.55;
        material.roughness = 0.23;
        if ('clearcoat' in material) { material.clearcoat = 0.85; material.clearcoatRoughness = 0.13; }
        material.envMapIntensity = 0.85;
        paints.push(material);
      }
      if (name.includes('glass')) {
        material.envMapIntensity = 0.75;
        child.castShadow = false;
      }
    }
  });

  // Static material batching preserves the complete high-resolution silhouette
  // and lamp/glass geometry while making several real cars affordable.
  model.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const batches = new Map();
  const originals = [];
  model.traverse((child) => {
    if (!child.isMesh || Array.isArray(child.material)) return;
    const key = child.material.uuid;
    if (!batches.has(key)) batches.set(key, { material: child.material, geometries: [] });
    const geometry = child.geometry.clone();
    geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
    if (nonIndexed !== geometry) geometry.dispose();
    // All market car geometries have position/normal/uv; dropping auxiliary
    // attributes makes material merging deterministic.
    for (const name of Object.keys(nonIndexed.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) nonIndexed.deleteAttribute(name);
    }
    if (!nonIndexed.attributes.uv) {
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nonIndexed.attributes.position.count * 2), 2));
    }
    batches.get(key).geometries.push(nonIndexed);
    originals.push(child);
  });
  for (const child of originals) child.removeFromParent();
  for (const batch of batches.values()) {
    const geometry = mergeGeometries(batch.geometries, false);
    batch.geometries.forEach((item) => item.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, batch.material);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    model.add(mesh);
  }
  root.userData.paintMaterials = paints;
  return root;
}

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createVehicleFleet(world, source, count, { length = 4.9, colors = [] } = {}) {
  const template = createVehicleInstance(source, { paint: 0xffffff, length });
  template.updateMatrixWorld(true);
  const groups = Array.from({ length: count }, () => new THREE.Object3D());
  const batches = [];
  const paintMaterials = new Set(template.userData.paintMaterials || []);
  template.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, count);
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instances.frustumCulled = false;
    instances.receiveShadow = true;
    instances.castShadow = false;
    if (paintMaterials.has(mesh.material)) {
      mesh.material.color.set(0xffffff);
      for (let i = 0; i < count; i++) instances.setColorAt(i, new THREE.Color(colors[i] ?? 0xffffff));
      instances.instanceColor.needsUpdate = true;
    }
    world.add(instances);
    batches.push({ source: mesh, instances });
  });
  const matrix = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  function sync() {
    groups.forEach((group) => group.updateMatrixWorld(true));
    for (const batch of batches) {
      for (let i = 0; i < count; i++) {
        if (groups[i].visible) matrix.multiplyMatrices(groups[i].matrixWorld, batch.source.matrixWorld);
        else matrix.copy(hidden);
        batch.instances.setMatrixAt(i, matrix);
      }
      batch.instances.instanceMatrix.needsUpdate = true;
    }
  }
  sync();
  return { groups, sync, drawCalls: batches.length };
}

export function createPedestrianInstance(people, index = 0) {
  const useMichelle = index % 5 !== 0;
  const source = useMichelle ? people.michelle : people.soldier;
  const model = cloneSkeleton(source);
  const tint = [0xb8c0c8, 0x8f3445, 0x315978, 0x6e7657, 0xc3aa83, 0x363b48][index % 6];
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = false;
    child.receiveShadow = true;
    child.frustumCulled = false;
    child.material = child.material.clone();
    if (!useMichelle && child.material.name?.toLowerCase().includes('body')) child.material.color.set(tint);
    if (useMichelle) child.material.color.lerp(new THREE.Color(tint), 0.12);
  });
  const root = new THREE.Group();
  root.add(model);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = (1.62 + (index % 7) * 0.025) / size.y;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  const mixer = new THREE.AnimationMixer(model);
  const clip = useMichelle ? people.walk : (index % 3 ? people.walk : people.idle);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = (index * 0.173) % clip.duration;
  mixer.update(index * 0.07);
  return { root, mixer, walking: clip === people.walk };
}
