import * as THREE from 'three';
import { createRealCar } from '../real-car.js';

function decal(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.channel = 1;
  map.anisotropy = 4;
  return map;
}

function stripes(base) {
  return decal(1024, 16, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 16);
    ctx.fillStyle = '#fffdf6';
    for (const side of [-1, 1]) {
      ctx.fillRect(512 + side * 16, 0, side * 96, 16);
      ctx.fillRect(512 + side * 118, 0, side * 5, 16);
    }
  });
}

// Project in car coordinates before adding the car to the race scene. Keep
// the source UVs for ambient occlusion, metalness and roughness.
function projectDecal(mesh, plate = false) {
  const source = mesh.geometry;
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attribute] of Object.entries(source.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  const position = source.attributes.position;
  const uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (plate) {
      uv.setXY(i, .5 - Math.sign(p.x) * p.z / .48, (p.y - .44) / .15);
    } else {
      uv.setXY(i, .5 + p.z / 2, .5);
    }
  }
  mesh.geometry = geometry.setAttribute('uv1', uv);
}

function addAeroKit(group) {
  const graphite = new THREE.MeshStandardMaterial({ color: 0x252932, roughness: .32, metalness: .52 });
  function panel(points, depth) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelSegments: 1, bevelThickness: .004, bevelSize: .004,
    });
    const mesh = new THREE.Mesh(geometry, graphite);
    group.add(mesh);
    return mesh;
  }
  const lip = [[-2.496, 0], [-2.487, .36], [-2.45, .62], [-2.31, .8], [-2.09, .94], [-1.99, .94], [-2.12, .68], [-2.14, 0]];
  panel([...lip, ...lip.slice(1, -1).reverse().map(([x, z]) => [x, -z])], .038)
    .rotateX(-Math.PI / 2).position.y = .202;
  for (const side of [-1, 1]) {
    panel([[-1.05, .23], [1.02, .23], [1.04, .34], [.74, .27], [-1.03, .27]], .105)
      .position.z = side * .947 - .0525;
    for (const z of [.21, .43, .65]) {
      const fin = panel([[1.98, .17], [2.39, .23], [2.44, .34], [2.02, .33]], .018);
      fin.position.set(-z * z * .34, 0, side * z - .009);
    }
  }
}

export async function createYU7GT({ detail = false, onProgress } = {}) {
  const car = await createRealCar({ detail, modelPath: detail ? 'models/yu7.glb' : 'models/yu7-game.glb', paint: 0xffffff, onProgress });
  car.group.name = 'YU7_GT';
  car.diagnostics.variant = 'YU7 GT';
  car.paintMaterial.map = stripes('#000000');
  // Keep the racing stripes white when carrying a showroom finish into a race.
  car.paintMaterial.color.set('#ff1926');
  car.paintMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), texture2D(map, vMapUv).r);');
  };
  car.paintMaterial.envMapIntensity = 1.25;
  car.paintMaterial.roughness = .19;
  const carbon = new THREE.MeshStandardMaterial({
    map: stripes('#141820'), metalness: .38, roughness: .2,
  });
  const plate = decal(512, 160, (ctx) => {
    ctx.fillStyle = '#090e14';
    ctx.fillRect(0, 0, 512, 160);
    ctx.font = 'italic 900 103px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText('YU7', 55, 111);
    ctx.fillStyle = '#ff4048';
    ctx.fillText('GT', 297, 111);
  });
  // The light atlas mixes the rear lamps with the headlights. Give the rear
  // lenses a separate red emission so the game's braking cue spans the hatch.
  car.brakeMaterial = new THREE.MeshStandardMaterial({
    color: 0x620006, emissive: 0xb80b16, emissiveIntensity: 3.4,
    roughness: .2, transparent: true, opacity: .68, depthWrite: false,
  });
  const tailLED = new THREE.MeshBasicMaterial({ color: 0xff8581, toneMapped: false });
  const runningLights = new THREE.MeshBasicMaterial({ color: 0xe4f9ff, toneMapped: false });
  car.group.updateMatrixWorld(true);
  car.group.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (mesh.material === car.paintMaterial) {
      projectDecal(mesh);
    } else if (/carRoof_yu7|carRoofSpoiler|carDuckTail/.test(mesh.name)) {
      projectDecal(mesh);
      mesh.material = carbon;
    } else if (mesh.name.includes('carPlate')) {
      projectDecal(mesh, true);
      mesh.material = new THREE.MeshBasicMaterial({ map: plate, toneMapped: false });
    } else if (mesh.name.includes('carLightGlass_Back')) {
      mesh.material = car.brakeMaterial;
    } else if (mesh.name.includes('carLight_bulb_2')) {
      mesh.material = tailLED;
    } else if (mesh.name.includes('carLight_bulb_1')) {
      mesh.material = runningLights;
    }
  });
  addAeroKit(car.group);
  const bounds=new THREE.Box3().setFromObject(car.group,true)
  const wheelX=car.wheels.map(w=>w.position.x)
  const axleScale=3/(Math.max(...wheelX)-Math.min(...wheelX))
  car.group.scale.set(5.015/(bounds.max.x-bounds.min.x),1.597/bounds.max.y,1)
  for(const wheel of car.wheels){
    wheel.position.x*=axleScale/car.group.scale.x
    wheel.userData.home.x=wheel.position.x
  }
  return car;
}
