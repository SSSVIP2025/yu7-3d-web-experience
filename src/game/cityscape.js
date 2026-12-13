import district from './district.json'
import {roomAtlas,retailFront} from './architecture.js'
import {buildDistrict} from './district.js'
import { avenue, wetRoad } from './avenue.js'
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const JIAOZI_RING = { x: 255, z: -389, innerRadius: 45, outerRadius: 55, deckY: 8.4 };
const TAU = Math.PI * 2;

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
    led.addColorStop(.77, variant ? '#1853bd' : '#b32f60'); led.addColorStop(1, '#25080d');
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
    ctx.fillStyle = '#fff2c9'; ctx.textAlign = 'center';
    ctx.font = '700 88px "Microsoft YaHei",sans-serif';
    ['成', '都', '金', '融', '城'].forEach((word, i) => ctx.fillText(word, w * .75, 880 + i * 108));
    ctx.fillStyle = 'rgba(8,5,8,.33)';
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = 'rgba(5,8,12,.56)';
    for (let y = 0; y < h; y += 20) ctx.fillRect(0, y, w, 1);
  });
  return { map, emissiveMap };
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
  const warmLight = new THREE.MeshBasicMaterial({ color: 0xff723c, toneMapped: false });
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
    const fascia = new THREE.Mesh(new THREE.TorusGeometry(radius, .34, 8, 160).rotateX(Math.PI / 2), warmLight);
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
  const scarlet=new THREE.MeshBasicMaterial({color:0xff3623,toneMapped:false})
  for(let j=0;j<192;j++){
    const a=j*TAU/192,b=(j+1)*TAU/192
    const pt=(u,y)=>new THREE.Vector3(x+55*Math.cos(u),deckY+y,z+55*Math.sin(u))
    cylinderBetween(group,pt(a,-.14),pt(b,1.22),.063,scarlet,5)
    cylinderBetween(group,pt(a,1.22),pt(b,-.14),.063,warmLight,5)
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
  for(const [index,[,height,,name,footprint]] of district.buildings.filter(r=>r[3].includes('双子塔')).entries()){
    // Reconstruct each curtain wall directly on its asymmetric mapped perimeter.
    const n=footprint.length
    const slope=(index?110:70)*Math.PI/180
    const axis=footprint.map(([x,z])=>x*Math.sin(slope)-z*Math.cos(slope))
    const low=Math.min(...axis),range=Math.max(...axis)-low
    const top=axis.map(a=>height-18*(a-low)/range)
    const pos=[],uv=[],idx=[],fins=[],rim=[]
    const pt=(i,j,shift=0)=>{
      const [x,z]=footprint[i%n]
      const t=j/58
      const y=5+195*t+(top[i%n]-200)*Math.max(0,1-(58-j)/6)
      return [x+shift,y,z]
    }
    for(let j=0;j<=58;j++)for(let i=0;i<=n;i++){
      const k=pos.length/3
      pos.push(...pt(i,j));uv.push(i/n,j/58)
      if(i&&j)idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
      if(i<n&&j%2===0)fins.push(...pt(i,j,-.12),...pt(i+1,j,-.12))
      if(i<n&&j===58)rim.push(...pt(i,j),...pt(i+1,j))
      if(i<n&&j<58&&j%3===0){
        const next=Math.min(j+3,58)
        fins.push(...pt(i,j,-.15),...pt(i+(j%2?1:n-1),next,-.15))
      }
    }
    const geom=new THREE.BufferGeometry()
    geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geom.setIndex(idx);geom.computeVertexNormals()
    const wire=(arr,color,opacity)=>{
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3))
      world.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity})))
    }
    wire(fins,0x92b0c7,.41);wire(rim,0xffe39c,1)
    const maps = towerTexture(index);
    const material = new THREE.MeshStandardMaterial({
      ...maps, emissive: 0xffffff, emissiveIntensity: 1.85,
      metalness: .48, roughness: .31, envMapIntensity: .65,
    });
    material.side=THREE.DoubleSide;
    material.onBeforeCompile=shader=>{
      shader.uniforms.beat={value:0}
      material.userData.clock=shader.uniforms.beat
      shader.fragmentShader='uniform float beat;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float wave=.5+.5*sin(vEmissiveMapUv.y*19.+beat+vEmissiveMapUv.x*6.283);
        totalEmissiveRadiance*=.75+.65*wave;
        totalEmissiveRadiance+=pow(wave,12.)*vec3(.16,.06,.025);
      `)
    }
    const tower=new THREE.Mesh(geom,material)
    tower.name=name
    tower.onBeforeRender=()=>{if(material.userData.clock)material.userData.clock.value=performance.now()*.0015}
    world.add(tower)
    addBox(world,new THREE.BoxGeometry(52,6,45),new THREE.MeshStandardMaterial({color:0x213643}),685,3,index?-425:-365)
  }
}

function addKiosksAndFurniture(world, path, rand, shopsMat) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x73533b, roughness: .64, metalness: .12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x263137, metalness: .7, roughness: .35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fb0b6, transparent: true, opacity: .34, roughness: .20, metalness: .2, depthWrite: false });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffc782, toneMapped: false });
  const shops = ['交子咖啡', '轻食', '便利店', '城市书房', '花艺', '银行', '甜品', '骑行驿站'];
  for (let i = 0; i < 8; i++) {
    const x = -112 + i * 29;
    const z = i % 2 ? -364 : -417;
    const kiosk = new THREE.Group();
    const storefront=new THREE.BoxGeometry(10,3.8,6)
    const uv=storefront.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setX(k,uv.getX(k)*.5+.25*(i%4))
    addBox(kiosk,storefront,shopsMat,0,1.9,0)
    for(const side of [-1,1]){
      addBox(kiosk,new THREE.BoxGeometry(10.3,.14,.8),dark,0,3.82,side*3.24)
      addBox(kiosk,new THREE.BoxGeometry(9.94,.06,.08),warm,0,3.71,side*3.48)
    }
    addBox(kiosk, new THREE.BoxGeometry(10.5, .25, 6.5), wood, 0, 4, 0);
    for (let s = -4; s <= 4; s += 1) addBox(kiosk, new THREE.BoxGeometry(.09, 3.7, 6.1), wood, s, 1.9, 0);
    addBox(kiosk, new THREE.BoxGeometry(8, .10, .12), warm, 0, 3.4, 3.06);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.25), new THREE.MeshBasicMaterial({ map: makeTextSign(shops[i], '', '#f1c893'), transparent: true }));
    sign.position.set(0, 3.15, z < -389 ? 3.08 : -3.08);
    if (z >= -389) sign.rotation.y = Math.PI;
    kiosk.add(sign);
    kiosk.position.set(x, 0, z);
    world.add(kiosk);
  }

  const benchGeo = new THREE.BoxGeometry(2.2, .16, .62);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c634b, roughness: .72 });
  const binGeo = new THREE.CylinderGeometry(.26, .29, .85, 10);
  const count = Math.ceil(path.length / 14) * 2;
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

  for (const [x, z, label] of [[-60, -413, '交子大道益州大道口'], [278, 20, '益州大道锦城大道口']]) {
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
  const indexes = [.165,.47,.665,.97].map(t=>Math.round(path.length*t));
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
  // Keep the four arterial streets visible beyond the rounded racing line.
  for(const side of [-1,1]){
    for(const alongX of [true,false]){
      for(const direction of [-1,1]){
        const length=alongX?390:326
        const corridor=new THREE.Group()
        corridor.position.set(alongX?direction*215:side*255,0,alongX?side*389:direction*349)
        corridor.rotation.y=alongX?(direction>0?0:Math.PI):(direction>0?-Math.PI/2:Math.PI/2)
        world.add(corridor)
        addBox(corridor,new THREE.BoxGeometry(length,.02,27),asphalt,length/2,-.008,0)
        for(const offset of [-13,-.16,.16,13])addBox(corridor,new THREE.BoxGeometry(length-56,.012,.12),white,length/2+28,.011,offset)
        for(let d=56;d<length;d+=10)for(const offset of [-8,-4,4,8]){
          addBox(corridor,new THREE.BoxGeometry(4,.012,.14),white,d,.011,offset)
        }
        for(let d=62;d<length;d+=32){
          for(const edge of [-1,1]){
            addBox(corridor,new THREE.BoxGeometry(.17,8,.17),pole,d,4,edge*14)
            addBox(corridor,new THREE.BoxGeometry(.25,.13,3),pole,d,8,edge*12.6)
            addBox(corridor,new THREE.BoxGeometry(.3,.11,1.25),white,d,7.9,edge*11.8)
          }
        }
      }
    }
  }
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

  const drains = new THREE.InstancedMesh(new THREE.BoxGeometry(1.05, .035, .42), metal, Math.ceil(path.length / 11) * 2);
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
    const size=mesh.geometry.attributes.position.count<90?275:165;
      const sector = `${Math.floor(position.x / size)},${Math.floor(position.z / size)}`;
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
    merged.name = meshes[0].name || `静态街景批次_${meshes.length}`;
    meshes.forEach((mesh) => { mesh.parent.remove(mesh); mesh.geometry.dispose(); });
    world.add(merged);
  }
}

export function createCityscape(world, path, { HX, HZ, RADIUS, ROAD_WIDTH, rand, trackSDF, assets }) {
  const roadMaterial = new THREE.MeshStandardMaterial({
    ...assets.asphalt, color: 0x5d6572, metalness: .20, roughness: .78,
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
    walk.name='Pavers';world.add(walk);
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

  const materials=[0,1,2,3].map(i=>roomAtlas(texture,i,assets.frontage))
  materials[4]=assets.frontage?roomAtlas(texture,4,assets.frontage):materials[3]
  assets.reflectMap=materials[0].map
  retailFront(world,addBox,texture,materials[3])
  buildDistrict(world,materials,trackSDF,addBox,makeTextSign)
  addTwinTowers(world);

  addJiaoziRing(world);
  addKiosksAndFurniture(world, path, rand,materials[4]);
  addIntersections(world, path);
  addSurfaceDetails(world, path, rand);
  avenue(world,path,rand,texture,makeTextSign,addBox,materials)
  batchStaticMeshes(world);
  wetRoad(world,road)
  return { road, ring: JIAOZI_RING };
}
