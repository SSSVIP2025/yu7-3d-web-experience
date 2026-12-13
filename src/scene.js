import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCarCover } from './cover.js';
import { createYU7GT } from './game/yu7-gt.js';
import { coupe } from './game/garage.js';

const clamp = THREE.MathUtils.clamp;
const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('fallback').style.display = 'grid';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090c11);
scene.fog = new THREE.FogExp2(0x090c11, 0.036);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.08, 140);
camera.position.set(-3.2, 1.25, 2.8);

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const env = pmrem.fromScene(room, 0.04);
scene.environment = env.texture;
scene.environmentIntensity = 0.68;
room.dispose();
pmrem.dispose();
RectAreaLightUniformsLib.init();

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.78, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 12;
controls.minPolarAngle = 0.28;
controls.maxPolarAngle = Math.PI * 0.48;
controls.enabled = false;

const hemi = new THREE.HemisphereLight(0xc6ddff, 0x16181c, 0.85);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xf2f6ff, 2.15);
key.position.set(-4, 8, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -7;
key.shadow.camera.right = 7;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -7;
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 24;
key.shadow.bias = -0.0004;
scene.add(key);
const rimLight = new THREE.DirectionalLight(0x8dbde8, 1.55);
rimLight.position.set(5, 4, -6);
scene.add(rimLight);
const frontFill = new THREE.RectAreaLight(0xe8f3ff, 4.5, 5, 3);
frontFill.position.set(-4, 3.4, 4);
frontFill.lookAt(0, 0.8, 0);
scene.add(frontFill);
const sideFill = new THREE.RectAreaLight(0xb8d9ef, 3.2, 4, 2);
sideFill.position.set(2, 3, -4);
sideFill.lookAt(0, 0.8, 0);
scene.add(sideFill);

const architecture = new THREE.Group();
scene.add(architecture);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x131923, metalness: 0.08, roughness: 0.87 }),
);
floor.position.y = -0.035;
floor.receiveShadow = true;
architecture.add(floor);
const mirror = new Reflector(new THREE.CircleGeometry(7.4, 96), {
  color: 0x363b42,
  textureWidth: Math.min(1024, innerWidth),
  textureHeight: Math.min(1024, innerHeight),
  clipBias: 0.003,
});
mirror.rotation.x = -Math.PI / 2;
mirror.position.y = -0.012;
architecture.add(mirror);
const shadowCatcher = new THREE.Mesh(
  new THREE.CircleGeometry(6.8, 72).rotateX(-Math.PI / 2),
  new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.38 }),
);
shadowCatcher.position.y = 0.003;
shadowCatcher.receiveShadow = true;
architecture.add(shadowCatcher);
const stageBase = new THREE.Mesh(
  new THREE.CylinderGeometry(7.45, 7.55, 0.12, 96),
  new THREE.MeshStandardMaterial({ color: 0x11161c, metalness: 0.75, roughness: 0.28 }),
);
stageBase.position.y = -0.11;
architecture.add(stageBase);
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(7.48, 0.012, 6, 128).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x698393, transparent: true, opacity: 0.58 }),
);
ring.position.y = -0.035;
architecture.add(ring);

const pillarMat = new THREE.MeshStandardMaterial({ color: 0x151a20, metalness: 0.68, roughness: 0.3 });
const lightMat = new THREE.MeshStandardMaterial({ color: 0xe3f0fa, emissive: 0xd6eaff, emissiveIntensity: 4, toneMapped: false });
for (let i = -3; i <= 3; i++) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 9), lightMat);
  bar.position.set(i * 1.7, 5.6, 0);
  architecture.add(bar);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 9.2), pillarMat);
  housing.position.set(i * 1.7, 5.68, 0);
  architecture.add(housing);
}
// Continuous cyclorama, including the view behind the original camera.
const rearWall = new THREE.Mesh(
  new THREE.CylinderGeometry(13, 11, 15, 96, 1, true),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying float height;
      void main(){
        height = position.y + 7.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying float height;
      void main(){
        vec3 ambient = vec3(.008,.011,.017);
        float wash = exp(-pow(abs(height-.72)*.59,2.));
        gl_FragColor = vec4(ambient + vec3(.042,.064,.091)*wash, 1.);
      }`,
  }),
);
rearWall.position.y = 7.45;
architecture.add(rearWall);

async function startShowroom() {
const yu = await createYU7GT({
  detail: true,
  onProgress: (message) => { document.querySelector('.loader p').textContent = message; },
});
const fleet = [yu, coupe(true), coupe(false)];
const specs = [
  ['小米 YU7 GT', '双电机四驱 · 纯电 SUV', '2.92', '300', '1,003', 'PS', '#ff1926', '樱桃红', 'https://ir.mi.com/static-files/3e95bb2c-b5c0-4c11-98ab-fc15c913210c#page=9'],
  ['法拉利 Purosangue', '6.5 L 自然吸气 V12 · 8 挡双离合', '3.3', '>310', '725', 'cv', '#d81320', '竞速红', 'https://cdn.ferrari.com/cms/network/media/pdf/CS_Ferrari_Purosangue_EN.pdf#page=15'],
  ['尚界 Z7 Ultra', '双电机四驱 · 纯电轿跑', '3.44', '239/242', '170 + 264', 'kW', '#e22b95', '电光紫粉', 'https://hima.auto/shangjie/z7-z7t/configuration/'],
];
let selected = 0, car = yu;
scene.add(...fleet.map(vehicle => vehicle.group));
const cover = createCarCover();
scene.add(cover);

const composer = new EffectComposer(renderer);
if (renderer.getPixelRatio() < 1.5) {
  composer.renderTarget1.samples = composer.renderTarget2.samples = 4;
}
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.20, 0.52, 1.15);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const introPositions = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-3.05, 1.10, 2.55),
  new THREE.Vector3(-4.4, 1.65, 4.15),
  new THREE.Vector3(-7.7, 2.65, 6.4),
  new THREE.Vector3(6.6, 2.4, -6.3),
  new THREE.Vector3(-7.1, 2.5, 6.4),
]);
const introTargets = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-1.65, 0.75, 0.42),
  new THREE.Vector3(-0.8, 0.76, 0),
  new THREE.Vector3(0, 0.78, 0),
  new THREE.Vector3(0.2, 0.8, 0),
  new THREE.Vector3(0, 0.78, 0),
]);
const sections = [...document.querySelectorAll('.chapter')];
const navButtons = [...document.querySelectorAll('[data-goto]')];
const progressEl = document.getElementById('progress');
const countEl = document.getElementById('chapter-count');
const cueText = document.querySelector('#scroll-cue span');
let activeChapter = -1;
let chapterLocal = 0;
let scrollProgress = 0;
let manualExplode = null;
let explodeTarget = 0;
let manualCamera = false;
let targetPaint = new THREE.Color(0x8f1028);
const camTarget = new THREE.Vector3();
const camPosition = new THREE.Vector3();
function framingScale() {
  const aspect = innerWidth / innerHeight;
  if (aspect <= 1) return Math.min(2.6, 1.09 / aspect);
  return Math.max(1, 1.93 / aspect);
}
function composeChapter() {
  if (document.body.classList.contains('menu-open')) {
    camera.clearViewOffset();
    return;
  }
  const portrait = innerWidth <= innerHeight;
  const x = portrait ? 0 : activeChapter === 2 ? .174 : -.15;
  const y = portrait ? (activeChapter === 0 ? -.11 : .14) : 0;
  camera.setViewOffset(innerWidth, innerHeight, x * innerWidth, y * innerHeight, innerWidth, innerHeight);
}
function goToChapter(index, local = 0) {
  const i = clamp(index, 0, 2);
  const section = sections[i];
  scrollTo({
    top: section.offsetTop + (section.offsetHeight - innerHeight) * clamp(local, 0, 1),
    behavior: 'instant',
  });
  updateScroll();
}
function enterShowroom(index = 0, local = 0) {
  document.getElementById('showroom-menu').classList.remove('visible');
  document.body.classList.remove('menu-open');
  activeChapter = -1;
  controls.maxDistance = 20;
  goToChapter(index, local);
}
function frameMenu() {
  const aspect = innerWidth / innerHeight;
  const distance = Math.max(7.7, 8.25 / aspect);
  controls.maxDistance = distance * 1.75;
  controls.minDistance = 3.4;
  camera.position.set(-.636 * distance, .61 + .218 * distance, .74 * distance);
  controls.target.set(0, .61, 0);
  composeChapter();
  controls.update();
}
function openMenu() {
  document.getElementById('showroom-menu').classList.add('visible');
  document.body.classList.add('menu-open');
  controls.enabled = true;
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.cursor = 'grab';
  manualExplode = null;
  car.setExplode(0);
  cover.userData.setReveal(1);
  frameMenu();
}
document.getElementById('choose-car').addEventListener('click', openMenu);

function selectCar(index) {
  selected = index;
  car = fleet[index];
  fleet.forEach((vehicle, i) => { vehicle.group.visible = index === i; });
  document.querySelectorAll('[data-car]').forEach((b,i) => b.setAttribute('aria-pressed',String(index === i)));
  window.__CAR_DIAGNOSTICS__ = car.diagnostics;
  const [label, engine, acceleration, speed, power, unit, color, colorName, source] = specs[index];
  document.getElementById('model-label').textContent = label;
  document.getElementById('powertrain').textContent = engine;
  document.getElementById('parts-hint').textContent = index ? '分离车顶、车身与四个车轮。' : '展开覆盖件、座舱与电驱组件。';
  document.getElementById('spec-link').href = source;
  const fields = [[acceleration,'s','0–100 km/h'],[speed,'km/h','最高车速'],[power,unit,index === 2 ? '前 / 后电机功率' : '最大马力']];
  for (const id of ['performance','intro-data']) {
    document.getElementById(id).innerHTML = fields.map(([value, unit, title]) =>
      `<div><strong>${value}<small>${unit}</small></strong><span>${title}</span></div>`).join('');
  }
  document.querySelectorAll('.drive-link,.menu-drive').forEach(link => { link.href = './drift.html?car=' + index; });
  const first = document.querySelector('.swatch');
  first.dataset.color = color;
  first.dataset.name = colorName;
  first.setAttribute('aria-label', colorName);
  first.style.setProperty('--swatch',color);
  let saved;
  try { saved = localStorage.getItem(paintKey()); } catch { /* optional */ }
  const choice = [...document.querySelectorAll('.swatch')].find(b => b.dataset.color === saved) || first;
  choice.click();
  car.paintMaterial.color.copy(targetPaint);
  car.setExplode(0);
}
const paintKey = () => selected ? 'jiaozi-paint-' + selected : 'yu7-paint';
for (const b of document.querySelectorAll('[data-car]')) {
  b.addEventListener('click', () => selectCar(Number(b.dataset.car)));
}

function updateScroll() {
  const y = window.scrollY;
  scrollProgress = clamp(y / (document.documentElement.scrollHeight - innerHeight), 0, 1);
  let index = 0;
  for (let i = 0; i < sections.length; i++) {
    if (y + innerHeight * 0.46 >= sections[i].offsetTop) index = i;
  }
  const section = sections[index];
  chapterLocal = clamp((y - section.offsetTop) / Math.max(1, section.offsetHeight - innerHeight), 0, 1);
  if (index !== activeChapter) {
    activeChapter = index;
    composeChapter();
    sections.forEach((s, i) => s.classList.toggle('active', i === index));
    navButtons.forEach((b, i) => b.setAttribute('aria-current', String(i === index)));
    countEl.textContent = `0${index + 1} / 03`;
    controls.enabled = index === 2 || document.body.classList.contains('menu-open');
    renderer.domElement.style.touchAction = controls.enabled ? 'none' : 'pan-y';
    renderer.domElement.style.cursor = index === 2 ? 'grab' : 'default';
    manualCamera = false;
    if (index !== 2) manualExplode = null;
    if (index === 2) {
      camera.position.set(-7 * framingScale(), 3.2, 6.6 * framingScale());
      controls.target.set(0, 1.13, 0);
      controls.update();
    }
  }
  progressEl.style.transform = `scaleX(${scrollProgress})`;
  cueText.textContent = index === 2 ? '回到开场' : '滚动探索';
}
addEventListener('scroll', updateScroll, { passive: true });
updateScroll();

for (const button of document.querySelectorAll('[data-start-chapter]')) {
  button.addEventListener('click', () => enterShowroom(Number(button.dataset.startChapter), 0));
}
addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && !document.body.classList.contains('menu-open')) openMenu();
});
for (const button of navButtons) {
  button.addEventListener('click', () => {
    document.getElementById(button.dataset.goto).scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });
}
document.getElementById('scroll-cue').addEventListener('click', () => {
  const target = sections[activeChapter + 1] || sections[0];
  target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
});
for (const button of document.querySelectorAll('.swatch')) {
  button.addEventListener('click', () => {
    targetPaint.set(button.dataset.color);
    document.getElementById('paint-name').textContent = `${button.dataset.name} · 金属清漆`;
    document.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    try { localStorage.setItem(paintKey(), button.dataset.color); } catch { /* private browsing */ }
  });
}
const initial = Number(new URLSearchParams(location.search).get('car'));
selectCar([0,1,2].includes(initial) ? initial : 0);
openMenu();
document.getElementById('explode-btn').addEventListener('click', () => { manualExplode = 1; });
document.getElementById('assemble-btn').addEventListener('click', () => { manualExplode = 0; });
controls.addEventListener('start', () => {
  manualCamera = true;
  renderer.domElement.style.cursor = 'grabbing';
});
controls.addEventListener('end', () => { renderer.domElement.style.cursor = controls.enabled ? 'grab' : 'default'; });

const clock = new THREE.Clock();
let simTime = 0;
let paused = false;
function sample(dt) {
  simTime += dt;
  if (document.body.classList.contains('menu-open')) { controls.update(); return; }
  if (activeChapter === 0) {
    const p = reducedMotion ? Math.round(chapterLocal * 3) / 3 : chapterLocal;
    introPositions.getPoint(p, camPosition);
    introTargets.getPoint(p, camTarget);
    camera.position.copy(camTarget).add(camPosition.sub(camTarget).multiplyScalar(framingScale()));
    controls.target.copy(camTarget);
    camera.lookAt(camTarget);
    cover.userData.setReveal(smooth(0.10, 0.74, chapterLocal));
    explodeTarget = 0;
  } else if (activeChapter === 1) {
    cover.userData.setReveal(1);
    const angle = -0.79 + chapterLocal * 0.42;
    const distance = 7.1 * framingScale();
    camera.position.set(Math.cos(angle) * distance, 2.15 + Math.sin(chapterLocal * Math.PI) * 0.25, Math.sin(angle) * -distance);
    controls.target.set(0, 0.80, 0);
    camera.lookAt(controls.target);
    explodeTarget = 0;
  } else {
    cover.userData.setReveal(1);
    if (!manualCamera) {
      const scale = framingScale();
      camPosition.set(-7 * scale, 3.2, 6.6 * scale);
      camTarget.set(0, 1.13, 0);
      camera.position.lerp(camPosition, 1 - Math.exp(-dt * 4));
      controls.target.lerp(camTarget, 1 - Math.exp(-dt * 4));
    }
    explodeTarget = manualExplode ?? smooth(0.08, 0.72, chapterLocal);
  }
  const paintBlend = 1 - Math.exp(-dt * 5.5);
  car.paintMaterial.color.lerp(targetPaint, paintBlend);
  car.setExplode(THREE.MathUtils.damp(car.explode, explodeTarget, 4.2, dt));
  controls.update();
}

function draw() {
  composer.render();
}
let dirty = true;
controls.addEventListener('change', () => { dirty = true; });
document.getElementById('showroom-menu').addEventListener('click', () => { dirty = true; });
renderer.setAnimationLoop((time) => {
  if (document.hidden) { clock.getDelta(); return; }
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) sample(dt);
  if (!document.body.classList.contains('menu-open') || dirty) {
    draw();
    dirty = false;
  }
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  updateScroll();
  if (document.body.classList.contains('menu-open')) frameMenu();
  else composeChapter();
  dirty = true;
});

window.__showroom = {
  get state() {
    return {
      chapter: ['intro', 'paint', 'structure'][activeChapter],
      model: selected,
      local: chapterLocal,
      paint: `#${car.paintMaterial.color.getHexString()}`,
      explode: car.explode,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
  },
  setChapter(index, local = 0.5) { enterShowroom(index, local); },
  openMenu,
  setPaint(color) {
    const button = document.querySelector(`[data-color="${color}"]`);
    if (button) button.click();
  },
};
window.__seek = (t) => {
  if (document.body.classList.contains('menu-open')) enterShowroom(0);
  paused = true;
  const p = clamp(Number(t) / 12, 0, 1);
  scrollTo({ top: p * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
  updateScroll();
  sample(0);
  car.setExplode(explodeTarget);
  car.paintMaterial.color.copy(targetPaint);
  draw();
};
window.__step = (dt = 1 / 60) => {
  sample(clamp(dt, 0, 0.1));
  draw();
};
window.__play = () => { paused = false; clock.getDelta(); };
const timeParam = new URLSearchParams(location.search).get('t');
if (timeParam !== null) window.__seek(timeParam);

sample(0);
draw();
window.__SCENE_READY__ = true;
requestAnimationFrame(() => {
  document.getElementById('loading').classList.add('done');
  setTimeout(() => document.getElementById('loading').remove(), 600);
});
}

startShowroom().catch((error) => {
  console.error('YU7 showroom initialization failed:', error);
  document.getElementById('loading').style.display = 'none';
  const fallback = document.getElementById('fallback');
  fallback.style.display = 'grid';
  fallback.querySelector('p').textContent = '高精度整车模型未能载入。请确认 models/yu7.glb 与本页面一起部署，然后刷新重试。';
});
