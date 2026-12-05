import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const smoothstep = THREE.MathUtils.smoothstep;

// Longitudinal sections follow the real model's bumper, bonnet, windscreen,
// roof, rear glass and tail. The cloth is a shell, never a flat cutting plane.
const PROFILE = [
  [-2.80, 1.16, .96], [-2.48, 1.24, 1.06], [-1.75, 1.21, 1.085],
  [-1.08, 1.24, 1.075], [-.64, 1.43, 1.04], [-.18, 1.65, .985],
  [.52, 1.69, .94], [1.16, 1.56, .965], [1.65, 1.25, 1.015],
  [2.15, 1.06, 1.045], [2.57, .98, 1.00], [2.72, .90, .90],
];

function profileAt(x) {
  let i = 0;
  while (i < PROFILE.length - 2 && x > PROFILE[i + 1][0]) i++;
  const a = PROFILE[i];
  const b = PROFILE[i + 1];
  const t = smoothstep(x, a[0], b[0]);
  return [THREE.MathUtils.lerp(a[1], b[1], t), THREE.MathUtils.lerp(a[2], b[2], t)];
}

function weaveTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#777';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 4) {
    ctx.fillStyle = i % 8 ? '#898989' : '#696969';
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillStyle = i % 8 ? '#666' : '#858585';
    ctx.fillRect(0, i, 128, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 10);
  return map;
}

function clothGeometry(segmentsX = 88, segmentsZ = 44) {
  const vertices = [];
  const indices = [];
  const uvs = [];
  for (let i = 0; i <= segmentsX; i++) {
    const u = i / segmentsX;
    const x = THREE.MathUtils.lerp(-2.80, 2.72, u);
    const [top, width] = profileAt(x);
    for (let j = 0; j <= segmentsZ; j++) {
      const v = j / segmentsZ * 2 - 1;
      const side = Math.abs(v);
      const mirror = Math.exp(-Math.pow((x + .78) / .53, 2)) * Math.pow(side, 4);
      let z;
      let y;
      if (side <= .62) {
        // Nearly horizontal roof / bonnet, extending well onto each shoulder.
        z = v / .62 * width * .78;
        y = top + .018 * (1 - side / .62);
      } else {
        // Past the shoulder the fabric turns down vertically OUTSIDE the body.
        // A linear z/y cross-section would cut diagonally through doors/wheels.
        const t = (side - .62) / .38;
        const fabricFold = .013 * Math.sin(x * 10.5 + t * 4.5) * Math.sin(t * Math.PI);
        z = Math.sign(v) * (width * .78 + .43 * Math.sin(t * Math.PI / 2) + mirror * .70 + fabricFold);
        y = top - (top - .14) * smoothstep(t, 0, 1) + mirror * .16;
      }
      const hem = Math.pow(side, 12) * (.012 + .012 * Math.sin(x * 5.2));
      const ripple = (.003 + side * .004) * Math.sin(x * 12.4 + v * 7.5)
        + .0025 * Math.sin(v * 31 + x * 3.2);
      vertices.push(x, y + hem + ripple, z);
      uvs.push(u, j / segmentsZ);
    }
  }
  for (let i = 0; i < segmentsX; i++) {
    for (let j = 0; j < segmentsZ; j++) {
      const a = i * (segmentsZ + 1) + j;
      const b = a + segmentsZ + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // Close the front and rear of the textile shell. Without these fans the
  // bumper remains visible through the open end even when the sides fit.
  for (const end of [0, 1]) {
    const row = end * segmentsX * (segmentsZ + 1);
    const x = end ? 2.72 : -2.80;
    const center = vertices.length / 3;
    vertices.push(x, .54, 0); uvs.push(end, .5);
    for (let j = 0; j < segmentsZ; j++) {
      if (end) indices.push(center, row + j, row + j + 1);
      else indices.push(center, row + j + 1, row + j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  return geometry;
}

export function createCarCover() {
  const geometry = clothGeometry();
  const position = geometry.attributes.position;
  const base = new Float32Array(position.array);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x303640,
    metalness: .04,
    roughness: .76,
    sheen: .55,
    sheenColor: new THREE.Color(0x9ca8b9),
    sheenRoughness: .64,
    bumpMap: weaveTexture(),
    bumpScale: .009,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });
  const cover = new THREE.Mesh(geometry, material);
  cover.name = 'TailoredFluidCover';
  cover.castShadow = true;
  cover.receiveShadow = true;
  let previous = -1;

  cover.userData.setReveal = (value) => {
    const p = clamp(value, 0, 1);
    if (Math.abs(p - previous) < .0001) return;
    previous = p;
    cover.visible = p < .998;
    if (!cover.visible) return;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i) * 2 - 1;
      const x = base[i * 3];
      const y = base[i * 3 + 1];
      const z = base[i * 3 + 2];
      // A travelling peel front lifts each section before carrying it rearward.
      const q = clamp((p * 1.48 - u * .48), 0, 1);
      const peel = q * q * (3 - 2 * q);
      const wave = Math.exp(-Math.pow((q - .24) / .19, 2));
      const gather = Math.exp(-Math.pow((q - .70) / .24, 2));
      const flow = Math.sin(u * 27 - p * 14 + v * 5.5);
      const sideGather = 1 - gather * .12;
      position.setXYZ(i,
        x + peel * (3.25 + .26 * Math.sin(v * 4)) + wave * (.14 + .16 * flow),
        y + Math.sin(peel * Math.PI * .72) * 1.55 + peel * .58
          + wave * (.11 + .07 * flow) + gather * .055 * Math.sin(v * 24 + u * 15),
        z * sideGather + wave * .045 * Math.sin(u * 31 + v * 9),
      );
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    material.opacity = 1 - smoothstep(p, .82, 1);
    material.depthWrite = p < .82;
  };
  cover.userData.setReveal(0);
  return cover;
}
