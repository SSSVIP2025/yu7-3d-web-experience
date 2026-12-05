import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const clamp = THREE.MathUtils.clamp;
const loader = new GLTFLoader();
const modelPromises = new Map();

function getModel(path) {
  if (!modelPromises.has(path)) {
    const url = new URL(`./${path}`, window.location.href).href;
    const promise = loader.loadAsync(url).catch((error) => {
      modelPromises.delete(path);
      throw error;
    });
    modelPromises.set(path, promise);
  }
  return modelPromises.get(path);
}

function centerOf(object) {
  return new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
}

export async function createRealCar({ paint = 0x8f1028, detail = true, modelPath = 'models/yu7.glb', onProgress } = {}) {
  onProgress?.('正在载入高精度整车模型');
  const gltf = await getModel(modelPath);
  const model = gltf.scene.clone(true);
  const materialClones = new Map();
  model.traverse((object) => {
    if (!object.isMesh) return;
    const cloneMaterial = (material) => {
      if (!materialClones.has(material.uuid)) materialClones.set(material.uuid, material.clone());
      return materialClones.get(material.uuid);
    };
    object.material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material);
  });
  model.updateMatrixWorld(true);

  const initialBounds = new THREE.Box3().setFromObject(model);
  const initialSize = initialBounds.getSize(new THREE.Vector3());
  const rawLongAxis = initialSize.x >= initialSize.z ? 'x' : 'z';
  let rawFront = 0;
  let lampCount = 0;
  model.traverse((object) => {
    if (!object.isMesh) return;
    const name = object.name.toLowerCase();
    if (name.includes('carlight_bulb') && !name.includes('backbulb')) {
      rawFront += centerOf(object)[rawLongAxis];
      lampCount++;
    }
  });
  if (lampCount) rawFront /= lampCount;
  const rawCenter = initialBounds.getCenter(new THREE.Vector3());
  const rawSign = rawFront < rawCenter[rawLongAxis] ? 1 : -1;
  model.rotation.y = (rawLongAxis === 'z'
    ? rawSign * Math.PI / 2
    : (rawSign < 0 ? Math.PI : 0)) + Math.PI;
  model.updateMatrixWorld(true);

  const rotatedBounds = new THREE.Box3().setFromObject(model);
  const rotatedSize = rotatedBounds.getSize(new THREE.Vector3());
  const scale = 5 / Math.max(rotatedSize.x, rotatedSize.z);
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  const scaledBounds = new THREE.Box3().setFromObject(model);
  const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(scaledCenter.x, scaledBounds.min.y, scaledCenter.z));
  model.updateMatrixWorld(true);

  const root = new THREE.Group();
  root.name = 'YU7_HighDetail';
  root.add(model);
  root.updateMatrixWorld(true);

  let paintMaterial;
  let headlightMaterial;
  let brakeMaterial;
  root.traverse((object) => {
    if (!object.isMesh) return;
    const name = object.name.toLowerCase();
    object.castShadow = detail || /carpaint|cartyre/.test(name);
    object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material.name === 'CarPaint') paintMaterial = material;
      if (material.name === 'Windows' || material.name === 'D_Glass' || material.name === 'Light_Glass') {
        object.castShadow = false;
        material.depthWrite = false;
      }
    }
    if (name.includes('carlight_bulb') && !name.includes('backbulb')) {
      if (!headlightMaterial) {
        headlightMaterial = object.material.clone();
        headlightMaterial.name = 'CAR_L_Headlights';
      }
      object.material = headlightMaterial;
    } else if (name.includes('carlight_backbulb')) {
      if (!brakeMaterial) {
        brakeMaterial = object.material.clone();
        brakeMaterial.name = 'CAR_L_BrakeLights';
      }
      object.material = brakeMaterial;
    }
  });
  if (!paintMaterial) throw new Error('高精度模型缺少 CarPaint 车漆材质');
  paintMaterial.color.set(paint);
  paintMaterial.metalness = 0.36;
  paintMaterial.roughness = 0.235;
  paintMaterial.clearcoat = 0.82;
  paintMaterial.clearcoatRoughness = 0.12;
  paintMaterial.envMapIntensity = 0.88;
  paintMaterial.needsUpdate = true;
  if (headlightMaterial) headlightMaterial.emissiveIntensity = 3.4;
  if (brakeMaterial) brakeMaterial.emissiveIntensity = 2.8;

  const assembly = model.getObjectByName('group1');
  const sourceParts = assembly ? [...assembly.children] : [];
  const parts = [];
  function movingPart(object, offset) {
    root.attach(object);
    object.userData.home = object.position.clone();
    object.userData.offset = offset.clone();
    parts.push(object);
    return object;
  }

  // Four wheel pivots are reconstructed from the real tyre centres. All rim,
  // vent, brake and hub pieces associated with a tyre share the same pivot.
  root.updateMatrixWorld(true);
  const tyreObjects = sourceParts.filter((object) => object.name.toLowerCase().includes('cartyre'));
  const wheels = [];
  const frontWheels = [];
  const wheelRelated = new Set();
  for (const tyre of tyreObjects) {
    const center = centerOf(tyre);
    const related = sourceParts.filter((object) => {
      const name = object.name.toLowerCase();
      if (!/(cartyre|wheel|brakedisc|caliper)/.test(name)) return false;
      const position = centerOf(object);
      return Math.hypot(position.x - center.x, position.z - center.z) < 0.48;
    });
    related.forEach((object) => wheelRelated.add(object));
    const pivot = new THREE.Group();
    pivot.name = `Wheel_${wheels.length + 1}`;
    pivot.rotation.order = 'YXZ';
    root.add(pivot);
    pivot.position.copy(center);
    root.updateMatrixWorld(true);
    for (const object of related) pivot.attach(object);
    pivot.userData.home = pivot.position.clone();
    pivot.userData.offset = new THREE.Vector3(center.x < 0 ? -0.38 : 0.38, 0.12, Math.sign(center.z) * 1.18);
    parts.push(pivot);
    wheels.push(pivot);
    if (center.x < 0) frontWheels.push(pivot);
  }

  root.updateMatrixWorld(true);
  for (const object of sourceParts) {
    if (wheelRelated.has(object)) continue;
    const name = object.name.toLowerCase();
    const center = centerOf(object);
    let offset = null;
    if (/carroof|roofspoiler|internal_roof|internal_frame_top|carbackdrop/.test(name)) {
      offset = new THREE.Vector3(0.25, 1.9, 0);
    } else if (/hoodoutlet|frontbonnetnet|headlamppanel/.test(name)) {
      offset = new THREE.Vector3(-1.15, 1.12, 0);
    } else if (/interna(l|l_).*seat|passengerseat/.test(name)) {
      offset = new THREE.Vector3(0.1, 0.78, Math.sign(center.z) * 0.48);
    } else if (/door|windowtrim|glass_front_2_side|glass_back_2_side/.test(name)) {
      offset = new THREE.Vector3(center.x < 0 ? -0.16 : 0.22, 0.28, Math.sign(center.z) * 1.42);
    } else if (name.includes('carpaint')) {
      if (Math.abs(center.z) > 0.65 && center.x > -1.25 && center.x < 1.45) {
        offset = new THREE.Vector3(center.x < 0 ? -0.16 : 0.22, 0.28, Math.sign(center.z) * 1.42);
      } else if (center.x < -1.15 && center.y > 0.72) {
        offset = new THREE.Vector3(-1.15, 1.12, 0);
      }
    } else if (/mirror_top|mirror_bottom/.test(name)) {
      offset = new THREE.Vector3(-0.15, 0.3, Math.sign(center.z) * 0.75);
    }
    if (offset) movingPart(object, offset);
  }

  // The technical illustration stays inside the chassis envelope. These are
  // compact axle-drive assemblies, not loose cylinders protruding from a bumper.
  let technicalLayer = null;
  let batteryLayer = null;
  if (detail) {
    const technical = new THREE.Group();
    technical.name = 'ElectricArchitecture';
    technicalLayer = technical;
    root.add(technical);
    const batteryMat = new THREE.MeshStandardMaterial({ color: 0x34434a, metalness: 0.76, roughness: 0.34 });
    const motorMat = new THREE.MeshStandardMaterial({ color: 0x687780, metalness: 0.86, roughness: 0.30 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x141b20, metalness: 0.55, roughness: 0.42 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xd66a20, emissive: 0x7d2106, emissiveIntensity: .18, metalness: .28, roughness: .44 });
    const battery = new THREE.Group();
    battery.name = 'UnderfloorBattery';
    batteryLayer = battery;
    technical.add(battery);
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 1.43), batteryMat);
    caseMesh.position.y = 0.23;
    battery.add(caseMesh);
    for (let i = -5; i <= 5; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.155, 1.45), trimMat);
      rib.position.set(i * 0.225, 0.23, 0);
      battery.add(rib);
    }
    movingPart(battery, new THREE.Vector3(0.2, 0.16, -2.18));
    for (const x of [-1.48, 1.48]) {
      const drive = new THREE.Group();
      drive.name = x < 0 ? 'FrontAxleDrive' : 'RearAxleDrive';
      drive.position.set(x, .36, 0);
      technical.add(drive);
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(.165, .165, .52, 24), motorMat);
      housing.rotation.x = Math.PI / 2;
      drive.add(housing);
      for (let rib = -2; rib <= 2; rib++) {
        const cooling = new THREE.Mesh(new THREE.TorusGeometry(.17, .012, 5, 24), trimMat);
        cooling.position.z = rib * .09;
        drive.add(cooling);
      }
      for (const side of [-1, 1]) {
        const reducer = new THREE.Mesh(new THREE.BoxGeometry(.23, .22, .18), motorMat);
        reducer.position.set(.02, -.015, side * .33);
        drive.add(reducer);
      }
      const inverter = new THREE.Mesh(new THREE.BoxGeometry(.34, .085, .40), trimMat);
      inverter.position.set(.14, .18, 0);
      drive.add(inverter);
      const cablePath = new THREE.CatmullRomCurve3([
        new THREE.Vector3(.08, .21, .16), new THREE.Vector3(-.18, .25, .23),
        new THREE.Vector3(-Math.sign(x) * .36, .20, .28),
      ]);
      drive.add(new THREE.Mesh(new THREE.TubeGeometry(cablePath, 12, .022, 6, false), copperMat));
    }
    technical.traverse((object) => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });
    technical.visible = false;
    battery.visible = false;
  }

  let explodeValue = 0;
  function setExplode(value) {
    const next = clamp(value, 0, 1);
    if (Math.abs(next - explodeValue) < 0.00001) return;
    explodeValue = next;
    const eased = explodeValue * explodeValue * (3 - 2 * explodeValue);
    for (const object of parts) {
      object.position.copy(object.userData.home).addScaledVector(object.userData.offset, eased);
    }
    const showTechnical = explodeValue > .025;
    if (technicalLayer) technicalLayer.visible = showTechnical;
    if (batteryLayer) batteryLayer.visible = showTechnical;
  }

  const finalBounds = new THREE.Box3().setFromObject(root);
  const size = finalBounds.getSize(new THREE.Vector3());
  const diagnostics = {
    length: Number(size.x.toFixed(3)),
    width: Number(size.z.toFixed(3)),
    height: Number(size.y.toFixed(3)),
    wheelCount: wheels.length,
    frontWheelCount: frontWheels.length,
    paintMaterial: paintMaterial.name,
    source: '2025_xiaomi_yu7.glb',
  };
  if (wheels.length !== 4) console.warn('YU7 wheel pivot detection:', diagnostics);
  root.userData.diagnostics = diagnostics;
  onProgress?.('整车模型与发布会灯光已就绪');

  return {
    group: root,
    paintMaterial,
    parts,
    wheels,
    frontWheels,
    brakeMaterial: brakeMaterial || new THREE.MeshStandardMaterial({ color: 0xff2838 }),
    headlightMaterial: headlightMaterial || new THREE.MeshStandardMaterial({ color: 0xe9f5ff }),
    diagnostics,
    setPaint(color) { paintMaterial.color.set(color); },
    setExplode,
    get explode() { return explodeValue; },
  };
}
