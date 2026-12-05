import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const JIAOZI_RING = { x: 120, z: -130, innerRadius: 45, outerRadius: 55, deckY: 8.4 };
const TAU = Math.PI * 2;
const clamp01 = (value) => Math.max(0, Math.min(1, value));

function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function roundedPath(hx, hz, r) {
  const path = new THREE.Path();
  path.moveTo(-hx + r, -hz);
  path.lineTo(hx - r, -hz);
  path.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0, false);
  path.lineTo(hx, hz - r);
  path.absarc(hx - r, hz - r, r, 0, Math.PI / 2, false);
  path.lineTo(-hx + r, hz);
  path.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-hx, -hz + r);
  path.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

function ringGeometry(HX, HZ, RADIUS, inner, outer, segments = 40) {
  const shape = new THREE.Shape();
  const outside = roundedPath(HX + outer, HZ + outer, RADIUS + outer);
  shape.curves = outside.curves;
  shape.currentPoint.copy(outside.currentPoint);
  shape.holes.push(roundedPath(HX + inner, HZ + inner, RADIUS + inner));
  return new THREE.ShapeGeometry(shape, segments).rotateX(-Math.PI / 2);
}

function solidGeometry(HX, HZ, RADIUS, inset, segments = 40) {
  const path = roundedPath(HX - inset, HZ - inset, RADIUS - inset);
  const shape = new THREE.Shape();
  shape.curves = path.curves;
  shape.currentPoint.copy(path.currentPoint);
  return new THREE.ShapeGeometry(shape, segments).rotateX(-Math.PI / 2);
}

function makeTextSign(text, subtitle = '', color = '#9de8ff', width = 768) {
  return texture(width, 192, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(5,13,19,.88)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f3f7f8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${subtitle ? 80 : 96}px "Microsoft YaHei",sans-serif`;
    ctx.fillText(text, w / 2, subtitle ? h * .40 : h * .52);
    if (subtitle) {
      ctx.fillStyle = color;
      ctx.font = '28px "Microsoft YaHei",sans-serif';
      ctx.fillText(subtitle, w / 2, h * .79);
    }
  });
}

function makeAsphalt(rand) {
  const map = texture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#292d31';
    ctx.fillRect(0, 0, w, h);
    const image = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < image.data.length; i += 4) {
      const noise = Math.floor((rand() - .5) * 19);
      image.data[i] += noise;
      image.data[i + 1] += noise;
      image.data[i + 2] += noise;
    }
    ctx.putImageData(image, 0, 0);
    ctx.strokeStyle = 'rgba(8,11,13,.17)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      let x = rand() * w;
      let y = rand() * h;
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (rand() - .5) * 55; y += rand() * 30; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(.065, .065);
  return map;
}

function makePavers() {
  const map = texture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5b6266';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#343b40';
    ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      for (let x = (y / 32 % 2) * 32; x <= w; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(.13, .13);
  return map;
}

function facadeTexture(rand, style = 0) {
  return texture(512, 1024, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, style === 2 ? '#253b48' : '#142b39');
    gradient.addColorStop(.45, '#0d1c29');
    gradient.addColorStop(1, '#1d2d37');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    const cols = style === 1 ? 18 : 14;
    const rows = 40;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const lit = rand() > .80;
        ctx.fillStyle = lit
          ? (rand() > .32 ? `rgba(184,215,222,${.16 + rand() * .30})` : `rgba(255,201,133,${.18 + rand() * .27})`)
          : 'rgba(7,18,28,.38)';
        ctx.fillRect(x * w / cols + 2, y * h / rows + 3, w / cols - 4, h / rows - 6);
      }
    }
    ctx.strokeStyle = style === 2 ? '#54717c' : '#355360';
    ctx.lineWidth = style === 1 ? 3 : 2;
    for (let x = 0; x <= cols; x++) { ctx.beginPath(); ctx.moveTo(x * w / cols, 0); ctx.lineTo(x * w / cols, h); ctx.stroke(); }
    ctx.strokeStyle = '#263d49';
    for (let y = 0; y <= rows; y++) { ctx.beginPath(); ctx.moveTo(0, y * h / rows); ctx.lineTo(w, y * h / rows); ctx.stroke(); }
    if (style === 1) {
      ctx.fillStyle = 'rgba(99,167,183,.18)';
      for (let x = 0; x < cols; x += 3) ctx.fillRect(x * w / cols, 0, 5, h);
    }
  });
}

function towerTexture(variant = 0) {
  const map = texture(1024, 2048, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    gradient.addColorStop(0, '#07121d'); gradient.addColorStop(.35, '#304554');
    gradient.addColorStop(.55, '#172b3a'); gradient.addColorStop(1, '#07111c');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 20) {
      for (let x = 0; x < w; x += 23) {
        const n = Math.abs(Math.sin(x * 12.37 + y * 4.73));
        ctx.fillStyle = n > .91 ? 'rgba(235,205,157,.32)' : n > .83 ? 'rgba(157,198,212,.17)' : 'rgba(2,10,19,.28)';
        ctx.fillRect(x + 2, y + 3, 18, 13);
      }
    }
    ctx.strokeStyle = 'rgba(116,145,155,.35)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 23) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(174,189,192,.26)'; ctx.lineWidth = 2;
    for (let x = -80; x < w + 100; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 74) ctx.lineTo(x + Math.sin(y * .019 + x) * 34 + y * .055, y);
      ctx.stroke();
    }
  });
  const emissiveMap = texture(1024, 2048, (ctx, w, h) => {
    ctx.fillStyle = '#010205'; ctx.fillRect(0, 0, w, h);
    const led = ctx.createLinearGradient(0, 0, w, h);
    led.addColorStop(0, variant ? '#43130f' : '#54100e');
    led.addColorStop(.28, '#bd3c25'); led.addColorStop(.54, '#661516');
    led.addColorStop(.77, variant ? '#b56c2f' : '#c94a26'); led.addColorStop(1, '#25080d');
    ctx.fillStyle = led; ctx.fillRect(0, 120, w, 1560);
    ctx.globalCompositeOperation = 'screen';
    for (let band = 0; band < 11; band++) {
      const y = 180 + band * 139;
      const g = ctx.createLinearGradient(0, y, w, y + 110);
      g.addColorStop(0, 'rgba(255,128,61,.08)'); g.addColorStop(.5, 'rgba(255,202,118,.52)'); g.addColorStop(1, 'rgba(123,17,24,.04)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, y + 80); ctx.bezierCurveTo(w * .3, y - 80, w * .7, y + 190, w, y + 10); ctx.lineTo(w, y + 85); ctx.bezierCurveTo(w * .7, y + 250, w * .3, y - 10, 0, y + 145); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(255,211,151,.70)'; ctx.textAlign = 'center';
    ctx.font = '500 62px "Microsoft YaHei",sans-serif';
    ['成', '都', '金', '融', '城'].forEach((word, i) => ctx.fillText(word, w * .52, 830 + i * 92));
    ctx.fillStyle = 'rgba(8,5,8,.33)';
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = 'rgba(5,8,12,.56)';
    for (let y = 0; y < h; y += 20) ctx.fillRect(0, y, w, 1);
  });
  return { map, emissiveMap };
}

function facadeBoxGeometry(width, height, depth) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const nx = Math.abs(normal.getX(i));
    const u = nx > .5 ? position.getZ(i) + depth / 2 : position.getX(i) + width / 2;
    const v = position.getY(i) + height / 2;
    uv.setXY(i, u / 18, v / 24);
  }
  return geometry;
}

function addBox(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function cylinderBetween(parent, a, b, radius, material, radial = 8) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), radial), material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  parent.add(mesh);
  return mesh;
}

function addJiaoziRing(world) {
  const { x, z, innerRadius, outerRadius, deckY } = JIAOZI_RING;
  const group = new THREE.Group();
  group.name = '交子之环_90米内径_曲面钢结构';
  const steel = new THREE.MeshStandardMaterial({ color: 0xa7a39a, metalness: .82, roughness: .29, emissive: 0x7a361c, emissiveIntensity: .16 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x5f6668, metalness: .78, roughness: .38 });
  const warmLight = new THREE.MeshBasicMaterial({ color: 0xffb66e, toneMapped: false });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x777774, roughness: .66, metalness: .25, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x8eb5bd, transparent: true, opacity: .23, roughness: .13, metalness: .20, depthWrite: false, side: THREE.DoubleSide });
  function annulus(r0, r1, y, rise, material, segments = 160) {
    const vertices = [], indices = [];
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * TAU;
      for (let j = 0; j <= 4; j++) {
        const r = THREE.MathUtils.lerp(r0, r1, j / 4);
        vertices.push(x + Math.cos(a) * r, y + Math.sin(a * 2) * rise + Math.sin(j / 4 * Math.PI) * .10, z + Math.sin(a) * r);
      }
    }
    for (let i = 0; i < segments; i++) for (let j = 0; j < 4; j++) {
      const n = i * 5 + j;
      indices.push(n, n + 5, n + 1, n + 5, n + 6, n + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material));
  }
  annulus(innerRadius, outerRadius, deckY, .22, deckMat);
  annulus(48, 54.2, deckY + 3.35, .36, glassMat);
  for (const radius of [innerRadius, outerRadius]) {
    const fascia = new THREE.Mesh(new THREE.TorusGeometry(radius, .34, 8, 160).rotateX(Math.PI / 2), steel);
    fascia.position.set(x, deckY - .18, z); group.add(fascia);
    for (const y of [deckY - .48, deckY + 1.22]) {
      const light = new THREE.Mesh(new THREE.TorusGeometry(radius, y < deckY ? .095 : .055, 6, 160).rotateX(Math.PI / 2), warmLight);
      light.position.set(x, y, z); group.add(light);
    }
  }
  for (const [radius, y, tube] of [[47.8, deckY + 3.28, .18], [54.2, deckY + 3.42, .25], [49.2, deckY + 3.15, .065]]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 7, 160).rotateX(Math.PI / 2), tube < .1 ? warmLight : steel);
    rim.position.set(x, y, z); group.add(rim);
  }
  // Dense radial and diagonal steel coffers are visible from the road below.
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * TAU;
    const b = a + TAU / 72;
    const point = (angle, r, y) => new THREE.Vector3(x + Math.cos(angle) * r, y + Math.sin(angle * 2) * .18, z + Math.sin(angle) * r);
    cylinderBetween(group, point(a, 45.2, deckY - .38), point(a, 54.8, deckY - .38), .055, darkSteel, 5);
    cylinderBetween(group, point(a, 45.3, deckY - .48), point(b, 54.7, deckY - .48), .045, steel, 5);
    cylinderBetween(group, point(a, 54.7, deckY - .52), point(b, 45.3, deckY - .52), .038, steel, 5);
    if (i % 2 === 0) {
      cylinderBetween(group, point(a, 48, deckY + 3.2), point(a + .025, 54.1, deckY + 3.4), .075, steel, 6);
      cylinderBetween(group, point(a, 45.15, deckY + .05), point(a, 45.15, deckY + 1.2), .036, steel, 5);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.85, 1.03, .045), glassMat);
      panel.position.copy(point(a + TAU / 144, 45.1, deckY + .66));
      panel.rotation.y = -a - Math.PI / 2; group.add(panel);
    }
  }
  for (const angle of [Math.PI * .25, Math.PI * .75, Math.PI * 1.25, Math.PI * 1.75]) {
    const top = new THREE.Vector3(x + Math.cos(angle) * 49.5, deckY - .52, z + Math.sin(angle) * 49.5);
    for (const spread of [-.13, .13]) {
      const foot = new THREE.Vector3(x + Math.cos(angle + spread) * 57.5, .12, z + Math.sin(angle + spread) * 57.5);
      cylinderBetween(group, foot, top, .53, steel, 12);
      const shoe = new THREE.Mesh(new THREE.CylinderGeometry(.88, 1.02, .30, 16), darkSteel);
      shoe.position.copy(foot); shoe.position.y = .15; group.add(shoe);
    }
  }
  const ringSign = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.65), new THREE.MeshBasicMaterial({ map: makeTextSign('交子之环', 'JIAOZI RING', '#ffb377'), transparent: true, side: THREE.DoubleSide }));
  ringSign.position.set(x - 42, deckY + 1.9, z - 31);
  ringSign.lookAt(x, deckY + 1, z); group.add(ringSign);
  world.add(group);
}

function addTwinTowers(world) {
  const stone = new THREE.MeshStandardMaterial({ color: 0x29343b, metalness: .55, roughness: .38 });
  const floorMetal = new THREE.MeshStandardMaterial({ color: 0x728188, metalness: .84, roughness: .27 });
  const floorLed = new THREE.MeshStandardMaterial({ color: 0x6e3529, emissive: 0xff9a58, emissiveIntensity: .52, metalness: .5, roughness: .32 });
  const veilMat = new THREE.LineBasicMaterial({ color: 0xa8b4b5, transparent: true, opacity: .30 });
  const profile = [
    new THREE.Vector2(11.7, 0), new THREE.Vector2(13.9, 9),
    new THREE.Vector2(14.45, 92), new THREE.Vector2(14.2, 145),
    new THREE.Vector2(13.3, 169), new THREE.Vector2(11.5, 179),
    new THREE.Vector2(7.1, 184), new THREE.Vector2(0, 185),
  ];
  const radiusAt = (y) => {
    for (let i = 0; i < profile.length - 1; i++) {
      if (y <= profile[i + 1].y) {
        const t = clamp01((y - profile[i].y) / (profile[i + 1].y - profile[i].y));
        return THREE.MathUtils.lerp(profile[i].x, profile[i + 1].x, t);
      }
    }
    return 0;
  };
  for (const [index, x, z, scale] of [[0, 150, -202, 1], [1, 205, -190, .965]]) {
    const maps = towerTexture(index);
    const material = new THREE.MeshStandardMaterial({
      ...maps, emissive: 0xffffff, emissiveIntensity: .72,
      metalness: .48, roughness: .31, envMapIntensity: .65,
    });
    const yScale = scale * 218 / 185;
    const tower = new THREE.Mesh(new THREE.LatheGeometry(profile, 80), material);
    tower.name = index ? '金融城双塔_北塔' : '金融城双塔_南塔';
    tower.scale.set(scale, yScale, scale * 1.13);
    tower.position.set(x, 5, z); world.add(tower);
    addBox(world, new THREE.BoxGeometry(39, 7, 40), stone, x, 3.5, z);
    for (let floor = 0; floor < 51; floor++) {
      const rawY = 8 + floor * 3.35;
      const radius = radiusAt(rawY) + .045;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, floor % 5 === 0 ? .060 : .025, 4, 80).rotateX(Math.PI / 2), floor % 5 === 0 ? floorLed : floorMetal);
      ring.scale.set(scale, 1, scale * 1.13);
      ring.position.set(x, 5 + rawY * yScale, z); world.add(ring);
    }
    const vertices = [];
    const netPoint = (a, y) => {
      const r = radiusAt(y) + .10;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    for (let column = 0; column < 30; column++) {
      const a = column / 30 * TAU;
      for (let level = 0; level < 18; level++) {
        const y = 7 + level * 9.4;
        const shift = (level % 2 ? 1 : -1) * .065 + Math.sin(column * 3.1 + level) * .018;
        vertices.push(...netPoint(a, y), ...netPoint(a + shift, Math.min(y + 10.5, 181)));
        if ((column + level) % 3 === 0) vertices.push(...netPoint(a, y), ...netPoint(a + .18, Math.min(y + 6.2, 181)));
      }
    }
    const netGeometry = new THREE.BufferGeometry();
    netGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const veil = new THREE.LineSegments(netGeometry, veilMat);
    veil.scale.copy(tower.scale); veil.position.copy(tower.position); world.add(veil);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(13.25, .085, 6, 80).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe2a575, toneMapped: false }));
    crown.scale.set(scale, 1, scale * 1.13); crown.position.set(x, 5 + 169 * yScale, z); world.add(crown);
  }
}

function addMallAndOffices(world, materials, stone, glass) {
  const mall = new THREE.Group();
  mall.name = '合景悠方_折面商业与入口塔楼';
  const champagne = new THREE.MeshStandardMaterial({ color: 0x887867, metalness: .72, roughness: .35 });
  const paleMetal = new THREE.MeshStandardMaterial({ color: 0xa39787, metalness: .68, roughness: .40 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x423d39, metalness: .68, roughness: .42 });
  const shopMap = texture(256, 256, (ctx, w, h) => {
    const glow = ctx.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, '#d4b582'); glow.addColorStop(.18, '#7c654b'); glow.addColorStop(1, '#211f1d');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,231,181,.82)';
    for (let x = 24; x < w; x += 52) { ctx.beginPath(); ctx.arc(x, 22, 5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(25,25,24,.62)';
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 96 + shelf * 48; ctx.fillRect(12, y, w - 24, 5);
      for (let item = 0; item < 10; item++) ctx.fillRect(18 + item * 23, y - 12 - (item % 3) * 4, 10, 12 + (item % 3) * 4);
    }
    ctx.fillStyle = 'rgba(15,18,19,.72)';
    ctx.beginPath(); ctx.arc(176, 148, 13, 0, TAU); ctx.fill(); ctx.fillRect(164, 160, 25, 70);
    ctx.strokeStyle = 'rgba(211,191,154,.35)'; ctx.lineWidth = 3; ctx.strokeRect(3, 3, w - 6, h - 6);
  });
  const warmGlass = new THREE.MeshStandardMaterial({ map: shopMap, emissiveMap: shopMap, color: 0xbda98c, emissive: 0xffd19a, emissiveIntensity: .68, metalness: .18, roughness: .30 });
  const edge = new THREE.MeshBasicMaterial({ color: 0xf0c18a, toneMapped: false });
  addBox(mall, new THREE.BoxGeometry(96, 13, 43), stone, 0, 6.5, 0);
  addBox(mall, new THREE.BoxGeometry(43, 15, 39), champagne, -27, 20.2, -1);
  addBox(mall, new THREE.BoxGeometry(37, 11, 37), paleMetal, 29, 18.7, -2);
  addBox(mall, new THREE.BoxGeometry(26, 38, 22), glass, -7, 30, -4);
  addBox(mall, new THREE.BoxGeometry(20, 8, 25), glass, 9, 19, 5);
  // Three floors of individually recessed, warm shopfront glazing.
  for (let floor = 0; floor < 3; floor++) {
    for (let bay = 0; bay < 16; bay++) {
      const bx = -44 + bay * 5.8;
      addBox(mall, new THREE.BoxGeometry(4.95, 2.75, .14), (bay + floor) % 4 === 0 ? glass : warmGlass, bx, 2.5 + floor * 3.65, 21.57);
      addBox(mall, new THREE.BoxGeometry(.11, 3.0, .24), darkMetal, bx - 2.65, 2.5 + floor * 3.65, 21.66);
    }
    addBox(mall, new THREE.BoxGeometry(95, .11, .18), edge, 0, 4.05 + floor * 3.65, 21.76);
  }
  // Triangulated origami panels break up the metallic upper facade.
  for (let bay = 0; bay < 9; bay++) {
    const x0 = -47 + bay * 5.0;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      x0, 13.2, 20.62, x0 + 5, 13.2, 20.62, x0 + 2.1, 27.3 - (bay % 3) * 1.6, 22.05,
      x0 + 5, 13.2, 20.62, x0 + 5, 25.8 - (bay % 2) * 2.0, 20.75, x0 + 2.1, 27.3 - (bay % 3) * 1.6, 22.05,
    ], 3));
    geometry.computeVertexNormals();
    mall.add(new THREE.Mesh(geometry, bay % 3 === 0 ? paleMetal : bay % 3 === 1 ? champagne : darkMetal));
  }
  // Slender entrance mullions and projecting, illuminated canopy.
  for (let i = 0; i < 8; i++) addBox(mall, new THREE.BoxGeometry(.12, 31, .18), paleMetal, -17 + i * 2.85, 32.5, 7.08);
  const awning = addBox(mall, new THREE.BoxGeometry(31, .35, 7.2), champagne, -7, 12.5, 23.8);
  awning.rotation.x = -.075;
  addBox(mall, new THREE.BoxGeometry(31, .09, .15), edge, -7, 12.22, 27.35);
  const ledMap = texture(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#6b1715'); g.addColorStop(.5, '#d2834d'); g.addColorStop(1, '#253d52');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,220,168,.65)'; ctx.lineWidth = 7;
    for (let i = -3; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 100, h); ctx.lineTo(i * 100 + 260, 0); ctx.stroke(); }
    ctx.fillStyle = '#fff1d9'; ctx.textAlign = 'center'; ctx.font = '700 106px sans-serif'; ctx.fillText('U FUN', w / 2, h * .53);
    ctx.font = '42px "Microsoft YaHei",sans-serif'; ctx.fillText('合景 · 悠方', w / 2, h * .68);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(23, 18), new THREE.MeshBasicMaterial({ map: ledMap, toneMapped: false }));
  screen.position.set(30, 22, 19.1); mall.add(screen);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.8), new THREE.MeshBasicMaterial({ map: makeTextSign('合景·悠方', 'U FUN · CHENGDU', '#efc692'), transparent: true }));
  sign.position.set(-7, 43.5, 7.15); mall.add(sign);
  mall.position.set(-15, 0, -191); world.add(mall);

  const finMat = new THREE.MeshStandardMaterial({ color: 0x819099, metalness: .86, roughness: .30 });
  const crown = new THREE.MeshBasicMaterial({ color: 0x91b3bd, toneMapped: false });
  const offices = [[-94, -217, 116, 35, 31], [61, -207, 105, 38, 32], [98, -237, 86, 30, 35]];
  for (const [index, [x, z, h, w, d]] of offices.entries()) {
    addBox(world, new THREE.BoxGeometry(w + 7, 9, d + 7), stone, x, 4.5, z);
    addBox(world, facadeBoxGeometry(w, h, d), materials[(index + 1) % materials.length], x, h / 2 + 8, z);
    addBox(world, new THREE.BoxGeometry(w * .72, 7, d * .72), glass, x, h + 11.5, z);
    for (let f = 0; f <= 12; f++) {
      const fx = x - w / 2 + f * w / 12;
      addBox(world, new THREE.BoxGeometry(.18, h + 1, .62), finMat, fx, h / 2 + 8, z + d / 2 + .28);
      addBox(world, new THREE.BoxGeometry(.18, h + 1, .62), finMat, fx, h / 2 + 8, z - d / 2 - .28);
    }
    for (let level = 0; level < 5; level++) addBox(world, new THREE.BoxGeometry(w + .5, .17, d + .5), finMat, x, 9 + level * h / 5, z);
    addBox(world, new THREE.BoxGeometry(w + .5, .18, d + .5), crown, x, h + 15.1, z);
    if (index === 1) {
      const officeSign = new THREE.Mesh(new THREE.PlaneGeometry(19, 3), new THREE.MeshBasicMaterial({ map: makeTextSign('中海国际中心', 'CHINA OVERSEAS', '#b6d5dc'), transparent: true }));
      officeSign.position.set(x, 20, z + d / 2 + .38); world.add(officeSign);
    }
  }
}

function addKiosksAndFurniture(world, path, rand) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x73533b, roughness: .64, metalness: .12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x263137, metalness: .7, roughness: .35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fb0b6, transparent: true, opacity: .34, roughness: .20, metalness: .2, depthWrite: false });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffc782, toneMapped: false });
  const shops = ['交子咖啡', '轻食', '便利店', '城市书房', '花艺', '银行', '甜品', '骑行驿站'];
  for (let i = 0; i < 8; i++) {
    const x = -112 + i * 29;
    const z = i % 2 ? -105 : -158;
    const kiosk = new THREE.Group();
    addBox(kiosk, new THREE.BoxGeometry(10, 3.8, 6), glass, 0, 1.9, 0);
    addBox(kiosk, new THREE.BoxGeometry(10.5, .25, 6.5), wood, 0, 4, 0);
    for (let s = -4; s <= 4; s += 1) addBox(kiosk, new THREE.BoxGeometry(.09, 3.7, 6.1), wood, s, 1.9, 0);
    addBox(kiosk, new THREE.BoxGeometry(8, .10, .12), warm, 0, 3.4, 3.06);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.25), new THREE.MeshBasicMaterial({ map: makeTextSign(shops[i], '', '#f1c893'), transparent: true }));
    sign.position.set(0, 3.15, z < -130 ? 3.08 : -3.08);
    if (z >= -130) sign.rotation.y = Math.PI;
    kiosk.add(sign);
    kiosk.position.set(x, 0, z);
    world.add(kiosk);
  }

  const benchGeo = new THREE.BoxGeometry(2.2, .16, .62);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c634b, roughness: .72 });
  const binGeo = new THREE.CylinderGeometry(.26, .29, .85, 10);
  const count = Math.floor(path.length / 14) * 2;
  const benches = new THREE.InstancedMesh(benchGeo, benchMat, count);
  const bins = new THREE.InstancedMesh(binGeo, dark, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < path.length; i += 14) {
    const p = path[i];
    for (const side of [-1, 1]) {
      const offset = side * 20.8;
      const x = p.x - p.tz * offset;
      const z = p.z + p.tx * offset;
      dummy.position.set(x, .48, z); dummy.rotation.set(0, -Math.atan2(p.tz, p.tx), 0); dummy.updateMatrix(); benches.setMatrixAt(n, dummy.matrix);
      dummy.position.set(x + p.tx * 1.7, .44, z + p.tz * 1.7); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); bins.setMatrixAt(n, dummy.matrix);
      n++;
    }
  }
  benches.count = bins.count = n;
  world.add(benches, bins);

  for (const [x, z, label] of [[-60, -154, '交子大道益州大道口'], [183, 20, '益州大道锦城大道口']]) {
    const shelter = new THREE.Group();
    addBox(shelter, new THREE.BoxGeometry(9, .18, 2.7), dark, 0, 3.1, 0);
    addBox(shelter, new THREE.BoxGeometry(9, 2.8, .10), glass, 0, 1.6, -1.1);
    for (const px of [-4.2, 4.2]) addBox(shelter, new THREE.BoxGeometry(.12, 3.1, .12), dark, px, 1.55, 0);
    addBox(shelter, new THREE.BoxGeometry(5.4, .16, .65), wood, 0, .55, -.55);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.15), new THREE.MeshBasicMaterial({ map: makeTextSign(label, '公交站台', '#8ee7ef'), transparent: true }));
    sign.position.set(0, 2.35, -1.03);
    shelter.add(sign);
    shelter.position.set(x, 0, z);
    world.add(shelter);
  }
}

function addIntersections(world, path) {
  const white = new THREE.MeshStandardMaterial({ color: 0xc9cfce, roughness: .8, emissive: 0x6c7775, emissiveIntensity: .12 });
  const pole = new THREE.MeshStandardMaterial({ color: 0x39484e, metalness: .72, roughness: .34 });
  const housing = new THREE.MeshStandardMaterial({ color: 0x172126, roughness: .45 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff3445, toneMapped: false });
  const green = new THREE.MeshBasicMaterial({ color: 0x55ffbb, toneMapped: false });
  const indexes = [60, 106, 184, 260];
  for (let k = 0; k < indexes.length; k++) {
    const p = path[indexes[k]];
    const yaw = -Math.atan2(p.tz, p.tx);
    for (let stripe = -10; stripe <= 10; stripe++) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(3.8, .018, .52), white);
      mark.position.set(p.x - p.tz * stripe * 1.08, .071, p.z + p.tx * stripe * 1.08);
      mark.rotation.y = yaw;
      world.add(mark);
    }
    const stop = new THREE.Mesh(new THREE.BoxGeometry(.38, .02, 12), white);
    stop.position.set(p.x - p.tx * 5 - p.tz * 6.5, .072, p.z - p.tz * 5 + p.tx * 6.5);
    stop.rotation.y = yaw;
    world.add(stop);
    for (const side of [-1, 1]) {
      const x = p.x - p.tz * side * 17.5;
      const z = p.z + p.tx * side * 17.5;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 6.2, 8), pole);
      mast.position.set(x, 3.1, z);
      world.add(mast);
      const box = new THREE.Mesh(new THREE.BoxGeometry(.48, 1.2, .45), housing);
      box.position.set(x, 5.75, z);
      world.add(box);
      for (let i = 0; i < 3; i++) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), i === (k % 2 ? 0 : 2) ? red : (i === (k % 2 ? 2 : 0) ? green : housing));
        lamp.position.set(x, 6.1 - i * .34, z + .23);
        world.add(lamp);
      }
    }
  }
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: .77, metalness: .12 });
  const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(30, 280).rotateX(-Math.PI / 2), asphalt);
  sideRoad.position.set(JIAOZI_RING.x, .015, JIAOZI_RING.z);
  world.add(sideRoad);
}

function addPark(world) {
  const lawn = new THREE.MeshStandardMaterial({ color: 0x18372d, roughness: .95 });
  const water = new THREE.MeshPhysicalMaterial({ color: 0x173c4a, metalness: .45, roughness: .16, clearcoat: 1, envMapIntensity: .9 });
  const lawnMesh = new THREE.Mesh(new THREE.CircleGeometry(70, 64).rotateX(-Math.PI / 2), lawn);
  lawnMesh.scale.set(1.4, 1, .75);
  lawnMesh.position.set(-10, .035, -20);
  world.add(lawnMesh);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(26, 64).rotateX(-Math.PI / 2), water);
  lake.scale.set(1.8, 1, .62);
  lake.position.set(-18, .07, -5);
  world.add(lake);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x9a8e79, roughness: .85 });
  const walk = new THREE.Mesh(new THREE.TorusGeometry(38, 1.2, 4, 96).rotateX(Math.PI / 2), pathMat);
  walk.scale.set(1.4, 1, .65);
  walk.position.set(-10, .08, -20);
  world.add(walk);
}

function addSurfaceDetails(world, path, rand) {
  const dummy = new THREE.Object3D();
  const patchMap = texture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(20,25,29,.76)';
    ctx.beginPath();
    ctx.moveTo(22, 45); ctx.lineTo(205, 20); ctx.lineTo(244, 72); ctx.lineTo(226, 223);
    ctx.lineTo(55, 239); ctx.lineTo(15, 182); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(4,7,9,.55)'; ctx.lineWidth = 5; ctx.stroke();
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(125,133,137,${rand() * .12})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });
  const patchMat = new THREE.MeshStandardMaterial({ map: patchMap, transparent: true, depthWrite: false, roughness: .62, metalness: .12, polygonOffset: true, polygonOffsetFactor: -2 });
  const patches = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), patchMat, 34);
  for (let i = 0; i < 34; i++) {
    const p = path[Math.floor(rand() * path.length)];
    const offset = (rand() - .5) * 20;
    dummy.position.set(p.x - p.tz * offset, .052, p.z + p.tx * offset);
    dummy.rotation.set(0, rand() * TAU, 0);
    dummy.scale.set(2 + rand() * 5, 1, 1.2 + rand() * 3);
    dummy.updateMatrix(); patches.setMatrixAt(i, dummy.matrix);
  }
  world.add(patches);

  const puddleMap = texture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(114,143,160,.52)'); g.addColorStop(.65, 'rgba(67,90,105,.28)'); g.addColorStop(1, 'rgba(27,39,47,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  const puddleMat = new THREE.MeshPhysicalMaterial({ map: puddleMap, color: 0x8a9daa, transparent: true, opacity: .32, depthWrite: false, metalness: .62, roughness: .08, clearcoat: 1, envMapIntensity: 1.15 });
  const puddles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), puddleMat, 42);
  for (let i = 0; i < 42; i++) {
    const p = path[Math.floor(rand() * path.length)];
    const offset = (i % 2 ? 1 : -1) * (10.2 + rand() * 3.4);
    dummy.position.set(p.x - p.tz * offset, .058, p.z + p.tx * offset);
    dummy.rotation.set(0, -Math.atan2(p.tz, p.tx), 0);
    dummy.scale.set(3 + rand() * 5, 1, .7 + rand() * 1.6);
    dummy.updateMatrix(); puddles.setMatrixAt(i, dummy.matrix);
  }
  world.add(puddles);

  const metal = new THREE.MeshStandardMaterial({ color: 0x30393e, metalness: .78, roughness: .48 });
  const covers = new THREE.InstancedMesh(new THREE.CylinderGeometry(.47, .47, .025, 24), metal, 28);
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(.39, .022, 5, 24).rotateX(Math.PI / 2), metal, 28);
  for (let i = 0; i < 28; i++) {
    const p = path[Math.floor((i + .5) / 28 * path.length) % path.length];
    const offset = i % 2 ? 3.3 : -3.3;
    const x = p.x - p.tz * offset, z = p.z + p.tx * offset;
    dummy.position.set(x, .058, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); covers.setMatrixAt(i, dummy.matrix);
    dummy.position.y = .077; dummy.updateMatrix(); rings.setMatrixAt(i, dummy.matrix);
  }
  world.add(covers, rings);

  const drains = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, .035, .42), metal, Math.floor(path.length / 11) * 2);
  let drainIndex = 0;
  for (let i = 0; i < path.length; i += 11) {
    const p = path[i];
    for (const side of [-1, 1]) {
      dummy.position.set(p.x - p.tz * side * 14.45, .067, p.z + p.tx * side * 14.45);
      dummy.rotation.set(0, -Math.atan2(p.tz, p.tx), 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      drains.setMatrixAt(drainIndex++, dummy.matrix);
    }
  }
  drains.count = drainIndex;
  world.add(drains);

  const arrowMap = texture(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(213,218,211,.68)';
    ctx.beginPath(); ctx.moveTo(w / 2, 12); ctx.lineTo(w - 15, 94); ctx.lineTo(w * .67, 94);
    ctx.lineTo(w * .67, h - 16); ctx.lineTo(w * .33, h - 16); ctx.lineTo(w * .33, 94); ctx.lineTo(15, 94); ctx.closePath(); ctx.fill();
  });
  const arrowMat = new THREE.MeshStandardMaterial({ map: arrowMap, transparent: true, depthWrite: false, roughness: .78, polygonOffset: true, polygonOffsetFactor: -3 });
  for (let i = 10; i < path.length; i += 23) {
    const p = path[i];
    const arrow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.6).rotateX(-Math.PI / 2), arrowMat);
    arrow.position.set(p.x - p.tz * 5.5, .074, p.z + p.tx * 5.5);
    arrow.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI;
    world.add(arrow);
  }

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8b9394, roughness: .83, metalness: .08 });
  for (const side of [-1, 1]) {
    const points = path.map((p) => new THREE.Vector3(p.x - p.tz * side * 15.05, .11, p.z + p.tx * side * 15.05));
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, path.length * 2, .13, 5, true), curbMat));
  }
}

function batchStaticMeshes(world) {
  world.updateMatrixWorld(true);
  const batches = new Map();
  const position = new THREE.Vector3();
  world.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(mesh.material)) return;
    const attributes = Object.keys(mesh.geometry.attributes).sort().join(',');
    mesh.getWorldPosition(position);
    // Sector batches retain material batching without forcing the GPU to draw
    // the entire financial district when most of it is behind the camera.
    const sector = `${Math.floor(position.x / 140)},${Math.floor(position.z / 140)}`;
    const key = `${mesh.material.uuid}:${attributes}:${mesh.geometry.index ? 1 : 0}:${sector}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const geometries = meshes.map((mesh) => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    const geometry = mergeGeometries(geometries, false);
    geometries.forEach((item) => item.dispose());
    if (!geometry) continue;
    const merged = new THREE.Mesh(geometry, meshes[0].material);
    merged.receiveShadow = meshes.some((mesh) => mesh.receiveShadow);
    merged.name = `静态街景批次_${meshes.length}`;
    meshes.forEach((mesh) => { mesh.parent.remove(mesh); mesh.geometry.dispose(); });
    world.add(merged);
  }
}

export function createCityscape(world, path, { HX, HZ, RADIUS, ROAD_WIDTH, rand, trackSDF, assets }) {
  const roadMaterial = new THREE.MeshStandardMaterial({
    ...assets.asphalt, color: 0x858f98, metalness: .20, roughness: .78,
    normalScale: new THREE.Vector2(.72, .72), envMapIntensity: .48,
  });
  const road = new THREE.Mesh(ringGeometry(HX, HZ, RADIUS, -ROAD_WIDTH / 2, ROAD_WIDTH / 2), roadMaterial);
  road.receiveShadow = true;
  world.add(road);

  const pavers = new THREE.MeshStandardMaterial({
    ...assets.pavement, color: 0xaeb4b5, roughness: .9, metalness: .04,
    normalScale: new THREE.Vector2(.55, .55), envMapIntensity: .28,
  });
  for (const [inner, outer] of [[15, 24], [-24, -15]]) {
    const walk = new THREE.Mesh(ringGeometry(HX, HZ, RADIUS, inner, outer), pavers);
    walk.position.y = .055;
    walk.receiveShadow = true;
    world.add(walk);
  }
  const park = new THREE.Mesh(solidGeometry(HX, HZ, RADIUS, 24), new THREE.MeshStandardMaterial({ color: 0x14241e, roughness: .94 }));
  park.position.y = -.015;
  world.add(park);

  const bikeMat = new THREE.MeshStandardMaterial({ color: 0x5d3d32, roughness: .78, metalness: .1 });
  for (const [inner, outer] of [[12.1, 14.1], [-14.1, -12.1]]) {
    const lane = new THREE.Mesh(ringGeometry(HX, HZ, RADIUS, inner, outer), bikeMat);
    lane.position.y = .028;
    world.add(lane);
  }

  const materials = [0x9da8b2, 0x738b9c, 0xb0a69b].map((color) => new THREE.MeshStandardMaterial({
    ...assets.facade, color, emissive: 0xffe0b5, emissiveIntensity: .58,
    normalScale: new THREE.Vector2(.32, .32), metalness: .30, roughness: .52,
    envMapIntensity: .48,
  }));
  const stone = new THREE.MeshStandardMaterial({ color: 0x3e4a51, roughness: .58, metalness: .28 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x294b5a, metalness: .35, roughness: .18, transparent: true, opacity: .78, depthWrite: false });
  const crownLight = new THREE.MeshBasicMaterial({ color: 0x638b9c, toneMapped: false });
  for (let x = -280; x <= 280; x += 54) {
    for (let z = -220; z <= 220; z += 52) {
      if (Math.abs(trackSDF(x, z)) < 43) continue;
      if (Math.abs(x) < 108 && z > -108 && z < 45) continue;
      if (z < -150 && x > -75 && x < 190) continue;
      if (x > 115 && x < 240 && z > -235 && z < -150) continue;
      const w = 24 + rand() * 18;
      const d = 22 + rand() * 18;
      const h = 20 + Math.pow(rand(), 1.45) * 88;
      const px = x + (rand() - .5) * 7;
      const pz = z + (rand() - .5) * 7;
      addBox(world, new THREE.BoxGeometry(w + 4, 7, d + 4), stone, px, 3.5, pz);
      addBox(world, facadeBoxGeometry(w, h, d), materials[Math.floor(rand() * materials.length)], px, h / 2 + 7, pz);
      addBox(world, new THREE.BoxGeometry(w + .2, .20, d + .2), crownLight, px, h + 7.2, pz);
      if (rand() > .55) addBox(world, new THREE.BoxGeometry(w * .62, 5, d * .62), stone, px, h + 9.5, pz);
    }
  }
  addMallAndOffices(world, materials, stone, glass);
  addTwinTowers(world);
  addPark(world);
  addJiaoziRing(world);
  addKiosksAndFurniture(world, path, rand);
  addIntersections(world, path);
  addSurfaceDetails(world, path, rand);
  batchStaticMeshes(world);
  return { road, ring: JIAOZI_RING };
}
