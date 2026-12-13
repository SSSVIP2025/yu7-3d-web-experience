import district from './district.json'
import {atmosphere} from './weather.js'
import { makeCabins } from './cockpit.js'
import { createPilot } from './copilot.js'
import { coupe } from './garage.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createYU7GT } from './yu7-gt.js';
import { createWorld, ROAD_WIDTH } from './world.js';
import { DriveAudio } from './audio.js';
import { createRace } from './race.js';
import { pathPose } from './path.js';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const keys = Object.create(null);
const keyboard=new Set(), touches=new Map()
function clearInputs(){
  keyboard.clear();touches.clear()
  for(const key of Object.keys(keys))keys[key]=false
  document.querySelectorAll('.touch-btn.active').forEach(b=>b.classList.remove('active'))
}
const audio = new DriveAudio();
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  $('fatal').style.display = 'grid';
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.84;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.domElement.className = 'webgl';
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07101c);
scene.fog = new THREE.Fog(0x25334d, 175, 1330);
const camera = new THREE.PerspectiveCamera(57, innerWidth / innerHeight, 0.1, 2100);
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.48;
room.dispose();
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0x829bc2, 0x152019, 1.15));
const moon = new THREE.DirectionalLight(0xb4ccff, 1.65);
moon.position.set(-80, 130, 60);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -35;
moon.shadow.camera.right = 35;
moon.shadow.camera.top = 35;
moon.shadow.camera.bottom = -35;
moon.shadow.camera.far = 300;
moon.shadow.bias = -0.0006;
scene.add(moon);
const cityFill = new THREE.DirectionalLight(0xffd7a0, 0.65);
cityFill.position.set(90, 45, -100);
scene.add(cityFill);

async function initGame() {
const [world,yu] = await Promise.all([createWorld(scene),createYU7GT()]);
const race = createRace(world);
const weather=atmosphere(scene,moon,cityFill,audio)
window.__CAR_DIAGNOSTICS__ = yu.diagnostics;
const fleet=[yu,coupe(true,world.assets.reflectMap),coupe(false,world.assets.reflectMap)]
const cabin=makeCabins(fleet,world.path,scene,renderer)
const car={...yu, group:new THREE.Group()}
// Arcade tuning is independent of the manufacturer figures shown in the garage.
const profiles = [
  { spec: '小米 YU7 GT　/　1003 PS · 零百 2.92 s', acceleration: 26, steer: .55, grip: 1.13, limit: 60, boostLimit: 73, trim: '#ff8585' },
  { spec: '法拉利 Purosangue　/　V12 · 725 cv · 零百 3.3 s', acceleration: 22, steer: .53, grip: .91, limit: 56, boostLimit: 69, trim: '#ffbe50' },
  { spec: '尚界 Z7 Ultra　/　双电机 · 434 kW · 零百 3.44 s', acceleration: 23, steer: .51, grip: 1.17, limit: 51, boostLimit: 64, trim: '#efafff' },
];
let model=0, assist=false, cue='直道加速'
const buttons=[...$('fleet').children]
function select(i){
  model=i
  document.body.classList.toggle('purosangue',i===1)
  try {
    const paint=localStorage.getItem(i?'jiaozi-paint-'+i:'yu7-paint')
    if(/^#[a-f0-9]{6}$/i.test(paint))fleet[i].paintMaterial.color.set(paint)
  } catch { /* Storage may be disabled. */ }
  fleet.forEach((v,j)=>{
    v.group.visible=i===j
    buttons[j].setAttribute('aria-pressed',String(i===j))
  })
  for(const k of ['brakeMaterial','wheels','frontWheels','paintMaterial'])car[k]=fleet[i][k]
  $('spec').textContent=profiles[i].spec
  document.querySelectorAll('a[href*=index]').forEach(a=>a.href='./index.html?car='+i)
}
fleet.forEach((v,i)=>{car.group.add(v.group);buttons[i].onclick=()=>select(i)})
const initial=Number(new URLSearchParams(location.search).get('car'))
select([1,2].includes(initial)?initial:0)
let cruise=false
function setPilot(on,automatic=false){
  if(assist!==on)pilot.reset()
  assist=on
  cruise=on&&automatic
  $('pilot').classList.toggle('on',on)
  $('pilot').setAttribute('aria-pressed',String(on))
  $('cruise').hidden=!on||state.mode!=='play'
  $('cruise').setAttribute('aria-pressed',String(cruise))
  $('cruise').textContent=cruise?'H · 取消自动油门':'H · 自动油门'
}
$('pilot').onclick=()=>{setPilot(!assist);$('pilot').blur()}
$('cruise').onclick=()=>{setPilot(true,!cruise);$('cruise').blur()}

scene.add(car.group);
const boostFlames = new THREE.Group();
const flameMaterial = new THREE.MeshBasicMaterial({ color: 0x72dfff, transparent: true, opacity: .82, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
for (const side of [-1, 1]) {
  const flame = new THREE.Mesh(new THREE.ConeGeometry(.10, .95, 10), flameMaterial);
  flame.rotation.z = -Math.PI / 2;
  flame.position.set(2.65, .36, side * .56);
  boostFlames.add(flame);
}
boostFlames.visible = false;
car.group.add(boostFlames);

const headlightTargetLeft = new THREE.Object3D();
const headlightTargetRight = new THREE.Object3D();
headlightTargetLeft.position.set(-28, 0.1, -1.2);
headlightTargetRight.position.set(-28, 0.1, 1.2);
car.group.add(headlightTargetLeft, headlightTargetRight);
for (const side of [-1, 1]) {
  const light = new THREE.SpotLight(0xd9edff, 95, 78, 0.42, 0.65, 1.25);
  light.position.set(-2.25, 0.84, side * 0.60);
  light.target = side < 0 ? headlightTargetLeft : headlightTargetRight;
  car.group.add(light);
}
const shadowTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0,0,0,.72)');
  gradient.addColorStop(0.55, 'rgba(0,0,0,.40)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();
const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
scene.add(contactShadow);

function createEffects() {
  const count = 160;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const lives = new Float32Array(count);
  positions.fill(-1000);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(210,220,226,.55)');
  g.addColorStop(0.45, 'rgba(180,195,205,.22)');
  g.addColorStop(1, 'rgba(160,175,185,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const material = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(canvas), size: 2.4, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.NormalBlending });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  function spawn(x, y, z, vx, vz) {
    const i = cursor++ % count;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    velocities[i * 3] = vx * 0.12 + Math.sin(i * 9.3) * 0.35;
    velocities[i * 3 + 1] = 0.55 + (i % 5) * 0.07;
    velocities[i * 3 + 2] = vz * 0.12 + Math.cos(i * 7.1) * 0.35;
    lives[i] = 1.25;
  }
  function update(dt) {
    for (let i = 0; i < count; i++) {
      if (lives[i] <= 0) continue;
      lives[i] -= dt;
      if (lives[i] <= 0) { positions[i * 3 + 1] = -1000; continue; }
      positions[i * 3] += velocities[i * 3] * dt;
      positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
    }
    geometry.attributes.position.needsUpdate = true;
  }
  return { spawn, update };
}
const smoke = createEffects();
const skidCount = 360;
const skidMesh = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.24, 1.35).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x090b0d, transparent: true, opacity: 0.48, depthWrite: false }),
  skidCount,
);
skidMesh.frustumCulled = false;
scene.add(skidMesh);
const skidDummy = new THREE.Object3D();
skidDummy.scale.setScalar(0);
skidDummy.updateMatrix();
for (let i = 0; i < skidCount; i++) skidMesh.setMatrixAt(i, skidDummy.matrix);
let skidCursor = 0;
function addSkid(x, z, heading) {
  skidDummy.position.set(x, 0.061, z);
  skidDummy.rotation.set(0, heading, 0);
  skidDummy.scale.setScalar(1);
  skidDummy.updateMatrix();
  skidMesh.setMatrixAt(skidCursor++ % skidCount, skidDummy.matrix);
  skidMesh.instanceMatrix.needsUpdate = true;
}

const state = {
  mode: 'title',
  x: world.path[0].x,
  z: world.path[0].z - 4.5,
  vx: 0,
  vz: 0,
  heading: Math.atan2(world.path[0].tz, -world.path[0].tx),
  steer: 0,
  speed: 0,
  slip: 0,
  rpm: 900,
  gear: 'N',
  lap: 1,
  lapsDone: 0,
  score: 0,
  time: 360,
  collisions: 0,
  comboDistance: 0,
  bestCombo: 0,
  cameraMode: 0,
  trackIndex: 0,
  previousProgress: 0,
  lapArmed: false,
  collisionCooldown: 0,
  effectTimer: 0,
  messageTimer: 0,
  muted: audio.muted,
  nitro: 65,
  boosting: false,
  rank: 4,
  nearMisses: 0,
  nearMissCooldown: 0,
  draftTime: 0,
  drafting: false,
};
const nearest = {};
const previousPose = { x: state.x, z: state.z, heading: state.heading };
function syncPreviousPose() {
  previousPose.x = state.x;
  previousPose.z = state.z;
  previousPose.heading = state.heading;
}
const desiredCamera = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
const lookTarget = new THREE.Vector3(state.x, 0.8, state.z);
let cameraSnap = true;
const routeLength = world.path.reduce((sum, point, index) => {
  const next = world.path[(index + 1) % world.path.length];
  return sum + Math.hypot(next.x - point.x, next.z - point.z);
}, 0);
const routeDrive = { active: false, progress: 0, lane: 0, speed: 16 };
const routeSample = {};
function applyRoutePose(progress, lane, forward) {
  // Cinematic driving uses the opposite lane convention to ambient traffic.
  const { tx, tz, yaw } = pathPose(world.path, progress, -lane, false, routeSample);
  state.x = routeSample.x;
  state.z = routeSample.z;
  state.heading = yaw;
  state.vx = tx * forward;
  state.vz = tz * forward;
  state.speed = forward;
  state.slip = 0;
  state.gear = String(clamp(Math.floor(forward * 3.6 / 34) + 1, 1, 6));
  state.rpm = 2100 + ((forward * 3.6) % 34) / 34 * 3900;
  world.nearest(state.x, state.z, state.trackIndex, nearest);
  state.trackIndex = nearest.index;
  state.previousProgress = nearest.progress;
}
const map = $('map');
const mapCtx = map.getContext('2d');
let bestScore = 0;
try { bestScore = Number(localStorage.getItem('yu7-drift-best')) || 0; } catch { /* optional */ }
function formatScore(value) { return Math.round(value).toString().padStart(6, '0'); }
function formatTime(value) {
  const safe = Math.max(0, Math.ceil(value));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}
function updateMuteLabels() {
  const text = state.muted ? '声音：关闭' : '声音：开启';
  $('title-mute').textContent = text;
  $('pause-mute').textContent = text;
  $('mute-btn').style.opacity = state.muted ? '0.55' : '1';
  $('mute-btn').setAttribute('aria-label', state.muted ? '恢复声音' : '静音');
}
updateMuteLabels();
$('best-hud').textContent = bestScore ? formatScore(bestScore) : '--';
if (bestScore) $('best-title').textContent = `本机最佳漂移积分 ${formatScore(bestScore)} · 3 辆对手 · 三圈城市赛`;

function showMessage(text) {
  $('message').textContent = text;
  $('message').style.opacity = '1';
  state.messageTimer = 1.8;
}
function setMode(mode) {
  weather.place(mode)
  state.mode = mode;
  $('pilot').hidden=mode!=='play';
  setPilot(assist)
  $('title-screen').classList.toggle('visible', mode === 'title');
  $('pause-screen').classList.toggle('visible', mode === 'pause');
  $('result-screen').classList.toggle('visible', mode === 'result');
  $('hud').classList.toggle('visible', mode === 'play' || mode === 'pause' || mode === 'result');
  $('touch').classList.toggle('playing', mode === 'play');
  if(mode!=='play')clearInputs()
}
const pilot=createPilot(scene,world,race,routeLength)
function resetRun() {
  pilot.reset()
  accumulator=0;cameraSnap=true;state.gate=1
  state.throttle=0;state.glance=0
  clearInputs()
  for(const v of world.traffic){v.nearMissCooldown=0;v.progress=v.start}
  routeDrive.active = false;
  const p = world.path[0];
  Object.assign(state, {
    x: p.x, z: p.z - 4.5, vx: 0, vz: 0,
    heading: Math.atan2(p.tz, -p.tx), steer: 0, speed: 0, slip: 0, rpm: 900, gear: 'N',
    lap: 1, lapsDone: 0, score: 0, time: 360, collisions: 0,
    comboDistance: 0, bestCombo: 0, trackIndex: 0, previousProgress: 0,
    lapArmed: false, collisionCooldown: 0, effectTimer: 0,
    nitro: 65, boosting: false, rank: 4, nearMisses: 0, nearMissCooldown: 0,
    draftTime: 0, drafting: false,
  });
  world.updateTraffic(0,state)
  world.presentTraffic(0,state)
  world.nearest(state.x,state.z,0,nearest);
  race.reset();
  syncPreviousPose();
  camera.position.set(state.x + 9, 4.2, state.z + 1);
  lookTarget.set(state.x, 0.8, state.z);
  updateHud();
}
async function startGame() {
  clock.getDelta();
  fpsTime=frames=0; fps=60;
  audio.init();
  resetRun();
  setMode('play');
  showMessage('第 1 圈 · 3 辆对手已就位');
}
function pauseGame() { if (state.mode === 'play') setMode('pause'); }
function resumeGame() { if (state.mode === 'pause') { setMode('play'); audio.init(); } }
function currentRank(){
  // Reversing across the line cannot put a car a full lap ahead.
  const p=nearest.progress
  return race.rank(state.lapsDone,p>state.gate/4+.001?p-1:p)
}
function finishRun(completed) {
  state.lapsDone = completed ? 3 : state.lap - 1;
  state.rank = completed ? 1+race.rivals.filter(v=>v.finished).length : currentRank();
  state.boosting = false;
  setMode('result');
  $('result-tag').textContent = completed ? `三圈城市赛 · 第 ${state.rank} 名` : '挑战时间结束';
  $('result-title').textContent = completed ? (state.rank === 1 ? '今晚，领跑成都。' : '夜色，已被征服。') : '下一次，再进一步。';
  $('result-rank').textContent = `${state.rank} / 4`;
  $('result-near').textContent = String(state.nearMisses);
  $('result-score').textContent = formatScore(state.score);
  $('result-laps').textContent = `${state.lapsDone} / 3`;
  $('result-combo').textContent = `${Math.round(state.bestCombo)} m`;
  $('result-collisions').textContent = String(state.collisions);
  if (state.score > bestScore) {
    bestScore = Math.round(state.score);
    try { localStorage.setItem('yu7-drift-best', String(bestScore)); } catch { /* optional */ }
    $('best-hud').textContent = formatScore(bestScore);
  }
  audio.checkpoint();
}
function toggleMute() {
  state.muted = audio.toggle();
  updateMuteLabels();
}
$('start-btn').addEventListener('click', startGame);
$('resume-btn').addEventListener('click', resumeGame);
$('restart-btn').addEventListener('click', startGame);
$('result-restart').addEventListener('click', startGame);
$('pause-btn').addEventListener('click', pauseGame);
$('mute-btn').addEventListener('click', toggleMute);
$('title-mute').addEventListener('click', toggleMute);
$('pause-mute').addEventListener('click', toggleMute);

function syncInput(code){
  const held=[...touches.values()].includes(code)
  keys[code]=keyboard.has(code)||held
  if(cruise&&keys[code]&&!['KeyW','ArrowUp','ShiftLeft','ShiftRight','KeyQ','KeyE'].includes(code))setPilot(false)
  return held
}
const controlled = new Set(['KeyQ','KeyE','KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']);
$('view-btn').onclick=()=>{
    state.cameraMode = (state.cameraMode + 1) % 3;
    cameraSnap = true;
    showMessage(['追随视角', matchMedia('(pointer:coarse)').matches?'驾驶席 · 按住两侧按钮侧看':'驾驶席 · 按住 Q / E 侧看', '漂移视角'][state.cameraMode]);
    $('view-btn').blur()
};
addEventListener('keydown', (event) => {
  if(event.target.tagName==='SELECT'||(event.code==='Space' && event.target.closest?.('#conditions')))return
  if(event.code==='KeyH'&&!event.repeat&&state.mode==='play')setPilot(true,!cruise)
  if(event.code==='KeyG' && !event.repeat && state.mode==='play') $('pilot').click();
  if (controlled.has(event.code)) event.preventDefault();
  if (event.code === 'Space' && state.mode === 'title' && !event.repeat) { startGame(); return; }
  if (event.code === 'Escape' && !event.repeat) {
    if (state.mode === 'play') pauseGame(); else if (state.mode === 'pause') resumeGame();
    return;
  }
  if (event.code === 'KeyM' && !event.repeat) toggleMute();
  if (event.code === 'KeyC' && !event.repeat && state.mode === 'play') $('view-btn').click();

  if (event.code === 'KeyR' && !event.repeat && state.mode === 'play') resetToRoad();
  if(state.mode==='play'&&controlled.has(event.code)&&!event.repeat){keyboard.add(event.code);syncInput(event.code)}
}, { passive: false });
addEventListener('keyup', (event) => { if(keyboard.delete(event.code))syncInput(event.code); });
addEventListener('blur',pauseGame);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
for (const button of document.querySelectorAll('.touch-btn')) {
  const code = button.dataset.key;
  const down = (event) => {
    event.preventDefault()
    if(state.mode!=='play')return
    if(event.isTrusted)button.setPointerCapture(event.pointerId)
    touches.set(event.pointerId,code)
    button.classList.toggle('active',syncInput(code))
  }
  const up = (event) => {
    if(touches.get(event.pointerId)!==code)return
    touches.delete(event.pointerId)
    button.classList.toggle('active',syncInput(code))
  }
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
}
function resetToRoad() {
  world.nearest(state.x, state.z, state.trackIndex, nearest);
  state.x = nearest.x + nearest.tz * 4.5;
  state.z = nearest.z - nearest.tx * 4.5;
  state.heading = Math.atan2(nearest.tz, -nearest.tx);
  state.vx = state.vz = 0;
  state.speed = 0;
  state.slip = 0;
  state.steer = 0;
  state.rpm = 900;
  state.gear = 'N';
  state.boosting = false;
  state.comboDistance = 0;
  state.draftTime = 0;
  state.drafting = false;
  pilot.reset();setPilot(assist);cameraSnap=true;
  state.collisionCooldown = 0;
  state.nearMissCooldown = 0;
  clearInputs()
  state.trackIndex = nearest.index;
  state.previousProgress = nearest.progress;
  syncPreviousPose();
  updateHud();
  showMessage('车辆已重置');
}

function collide(strength, nx, nz) {
  if (state.collisionCooldown <= 0) {
    state.collisions++;
    state.time = Math.max(0, state.time - 2);
    state.collisionCooldown = 0.65;
    audio.collision(strength);
    showMessage('碰撞 · 时间 -2 秒');
  }
  const dot = state.vx * nx + state.vz * nz;
  if (dot < 0) {
    state.vx -= 1.35 * dot * nx;
    state.vz -= 1.35 * dot * nz;
  }
  state.vx *= 0.68;
  state.vz *= 0.68;
  state.comboDistance *= .25;
  state.draftTime = 0;
  state.drafting = false;
}

const ratios=[53,88,129,174,221,282]
function physics(dt) {
  const profile = profiles[model];
  let throttle = keys.KeyS || keys.ArrowDown ? -1 : keys.KeyW || keys.ArrowUp ? 1 : 0;
  let steering = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const override=!!(steering||keys.Space||keys.KeyS||keys.ArrowDown)
  if(override&&cruise)setPilot(false)
  const manualSteer=override||!assist
  const handbrake = !!keys.Space;
  let nitroInput = !!(keys.ShiftLeft || keys.ShiftRight);
  state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);
  state.nearMissCooldown = Math.max(0, state.nearMissCooldown - dt);
  const oldFx = -Math.cos(state.heading);
  const oldFz = Math.sin(state.heading);
  const forwardSpeed = state.vx * oldFx + state.vz * oldFz;
  state.grip=weather.grip
  state.climate=weather.label
  const far=pathPose(world.path,state.previousProgress+(16+state.speed*.94)/routeLength)
  const bend=nearest.tx*far.tz-nearest.tz*far.tx
  const turn=Math.abs(bend)>.18
  const lane=assist?pilot.plan(state,dt,weather.grip,turn):-4
  const ahead=pathPose(world.path,state.previousProgress+(10+state.speed*.47)/routeLength,lane)
  cue=turn?(bend>0?'右弯':'左弯')+' · '+Math.round(72*Math.sqrt(weather.grip))+' km/h':state.drafting?'尾流 · 可超车':'直道加速'
  if(assist && !override && (cruise || forwardSpeed>=0)){
    const {alert,bendIn,reason}=pilot.status
    if(cruise)throttle=1
    if(alert)cue=alert+' · '+pilot.status.gap+' m'
    else if(!turn&&bendIn<145)cue='距弯道 '+bendIn+' m'
    else if(!turn)cue=reason
    const dx=ahead.x-state.x,dz=ahead.z-state.z
    steering=clamp(3.6*(oldFx*dz-oldFz*dx)/Math.max(1,Math.hypot(dx,dz)),-1,1)
    if(!throttle && state.speed<.5)steering=0
    if((turn || pilot.status.limit<forwardSpeed) && throttle>=0){
      nitroInput=false
      if(forwardSpeed>pilot.status.limit+2)throttle=-.32
      else if(forwardSpeed>pilot.status.limit)throttle=0
    }
  }else if(assist)cue='手动接管'
  state.boosting = nitroInput && throttle > 0 && forwardSpeed > 2 && state.nitro > .5 && !handbrake;
  if (state.boosting) state.nitro = Math.max(0, state.nitro - 24 * dt);
  state.throttle=throttle
  const acceleration = throttle >= 0 ? profile.acceleration + (state.boosting ? 16 : 0) + (state.drafting ? 2.8 : 0) : (forwardSpeed > 1 ? 28 : 10);
  state.vx += oldFx * throttle * acceleration * dt;
  state.vz += oldFz * throttle * acceleration * dt;
  const speedFactor = clamp(Math.abs(forwardSpeed) / 7, 0, 1);
  const steerTarget = steering * (handbrake ? 0.68 : (assist && !keys.KeyA && !keys.KeyD && !keys.ArrowLeft && !keys.ArrowRight ? .84 : profile.steer));
  state.steer = THREE.MathUtils.damp(state.steer, steerTarget, manualSteer ? (state.steer*steerTarget<=0 ? 27 : 19) : 6, dt);
  state.heading -= state.steer * speedFactor * (handbrake ? 1.9 : 1.18) * Math.sign(forwardSpeed || 1) * dt;

  const fx = -Math.cos(state.heading);
  const fz = Math.sin(state.heading);
  const rx = -fz;
  const rz = fx;
  let longitudinal = state.vx * fx + state.vz * fz;
  let lateral = state.vx * rx + state.vz * rz;
  const grip = handbrake ? 0.72 : (throttle > 0 && Math.abs(steering) ? 2.65 : 7.4);
  lateral *= Math.exp(-grip * profile.grip * weather.grip * dt);
  longitudinal *= Math.exp(-(0.19 + Math.abs(longitudinal) * 0.006 + (handbrake ? 0.72 : 0)) * dt);
  if (throttle < 0 && longitudinal > 0) longitudinal *= Math.exp(-2.6 * dt);
  longitudinal = clamp(longitudinal, -10, state.boosting ? profile.boostLimit : profile.limit);
  state.vx = fx * longitudinal + rx * lateral;
  state.vz = fz * longitudinal + rz * lateral;
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  state.speed = Math.hypot(state.vx, state.vz);
  state.slip = Math.atan2(Math.abs(lateral), Math.abs(longitudinal) + 0.3) * 180 / Math.PI;

  world.nearest(state.x, state.z, state.trackIndex, nearest);
  const roadEdge = ROAD_WIDTH / 2 - 1.15;
  if (nearest.distance > roadEdge) {
    const dx = state.x - nearest.x;
    const dz = state.z - nearest.z;
    const length = Math.max(0.001, Math.hypot(dx, dz));
    const nx = dx / length;
    const nz = dz / length;
    state.x = nearest.x + nx * roadEdge;
    state.z = nearest.z + nz * roadEdge;
    collide(state.speed, nx, nz);
  }
  const interactVehicle = (vehicle) => {
    vehicle.nearMissCooldown = Math.max(0, (vehicle.nearMissCooldown || 0) - dt);
    const dx = state.x - vehicle.x;
    const dz = state.z - vehicle.z;
    const collisionRadius = vehicle.radius || 2.65;
    if(Math.abs(dx)>collisionRadius+2.15 || Math.abs(dz)>collisionRadius+2.15)return
    const distance = Math.hypot(dx, dz);
    if (distance < collisionRadius) {
      const nx = distance > 0.001 ? dx / distance : -fx;
      const nz = distance > 0.001 ? dz / distance : -fz;
      state.x = vehicle.x + nx * collisionRadius;
      state.z = vehicle.z + nz * collisionRadius;
      collide(state.speed + vehicle.speed * 0.4, nx, nz);
      vehicle.nearMissCooldown = 5;
    } else if (distance < collisionRadius + 2.15 && state.speed > 12 && vehicle.nearMissCooldown <= 0 && state.nearMissCooldown <= 0) {
      vehicle.nearMissCooldown = 5;
      state.nearMissCooldown = .7;
      state.nearMisses++;
      state.score += 350;
      state.nitro = Math.min(100, state.nitro + 14);
      showMessage('近失误 +350 · 氮气 +14%');
    }
  };
  world.traffic.forEach(interactVehicle);
  race.rivals.forEach(interactVehicle);
  const rxDraft = -fz;
  const rzDraft = fx;
  let inDraft = false;
  for (const rival of race.rivals) {
    const dx = rival.x - state.x;
    const dz = rival.z - state.z;
    const ahead = dx * fx + dz * fz;
    const side = Math.abs(dx * rxDraft + dz * rzDraft);
    if (ahead > 3.5 && ahead < 15 && side < 3 && state.speed > 12) { inDraft = true; break; }
  }
  state.draftTime = clamp(state.draftTime + (inDraft ? dt : -dt * 2), 0, 2);
  state.drafting = state.draftTime > .75;
  if (state.drafting) {
    state.nitro = Math.min(100, state.nitro + 5.5 * dt);
    state.score += 25 * dt;
  }
  state.trackIndex = nearest.index;
  // Require ordered quarter gates, including after a reset near the finish.
  if(state.gate<4 && state.previousProgress<state.gate/4 && nearest.progress>=state.gate/4
      && nearest.progress-state.previousProgress<.05)state.gate++
  state.lapArmed=state.gate===4
  const movingForward = state.vx * nearest.tx + state.vz * nearest.tz > 0;
  if (movingForward && state.lapArmed && state.previousProgress > 0.90 && nearest.progress < 0.10) {
    state.lapArmed = false;
    state.gate=1;state.lapsDone++;
    if (state.lapsDone >= 3) { finishRun(true); return; }
    state.lap++;
    state.time = state.time + 12;
    audio.checkpoint();
    showMessage(`第 ${state.lap} 圈 · 奖励 12 秒`);
  }
  state.previousProgress = nearest.progress;
  state.rank = currentRank();
  state.time -= dt;
  if (state.time <= 0) { state.time = 0; finishRun(false); return; }

  const drifting = state.slip > 10 && state.speed > 7;
  if (drifting) {
    const gain = state.slip * state.speed * dt * 0.32;
    state.score += gain;
    state.comboDistance += state.speed * dt;
    state.bestCombo = Math.max(state.bestCombo, state.comboDistance);
    state.nitro = Math.min(100, state.nitro + (2.8 + state.slip * .045) * dt);
  } else {
    state.comboDistance = Math.max(0, state.comboDistance - dt * 9);
  }
  state.effectTimer -= dt;
  if ((drifting || (handbrake && state.speed > 5)) && state.effectTimer <= 0) {
    state.effectTimer = 0.055;
    const backX = state.x - fx * 1.45;
    const backZ = state.z - fz * 1.45;
    for (const side of [-1, 1]) {
      const x = backX + rx * side * 0.86;
      const z = backZ + rz * side * 0.86;
      smoke.spawn(x, 0.28, z, state.vx, state.vz);
      addSkid(x, z, state.heading);
    }
  }
  const kmh = state.speed * 3.6;
  // Adjacent ratios overlap, so small speed changes cannot alternate gears.
  let gear=Number(state.gear)||1
  while(gear<ratios.length&&kmh>ratios[gear-1])gear++
  while(gear>1&&kmh<ratios[gear-2]*.82)gear--
  state.gear=longitudinal<-.5?'R':kmh<2?'N':String(gear)
  const targetRpm=state.gear==='N'?900+Math.abs(throttle)*1600:
    Math.min(8100,960+6600*kmh/ratios[gear-1]+Math.abs(throttle)*360)
  state.rpm=THREE.MathUtils.damp(state.rpm,targetRpm,18,dt)
  car.brakeMaterial.emissiveIntensity = throttle < 0 ? 7 : 3.4;
  for (const wheel of car.wheels) wheel.rotation.z -= longitudinal * dt / 0.395;
  for (const wheel of car.frontWheels) wheel.rotation.y = state.steer * 0.55;
}

function updateCarAndCamera(dt, elapsed) {
  // Draw the latest fixed step and only predict the fractional remainder.
  const alpha = state.mode==='play' && !routeDrive.active ? 1+clamp(accumulator/STEP,0,1) : 1;
  const px = THREE.MathUtils.lerp(previousPose.x, state.x, alpha);
  const pz = THREE.MathUtils.lerp(previousPose.z, state.z, alpha);
  const headingDelta = Math.atan2(Math.sin(state.heading - previousPose.heading), Math.cos(state.heading - previousPose.heading));
  const heading = previousPose.heading + headingDelta * alpha;
  car.group.position.set(px, 0.035, pz);
  car.group.rotation.y = heading;
  car.group.rotation.z = THREE.MathUtils.damp(car.group.rotation.z, -state.steer * clamp(state.speed / 45, 0, 1) * 0.035, 5, dt);
  boostFlames.visible = state.boosting && state.mode === 'play';
  if (boostFlames.visible) boostFlames.scale.set(1 + Math.sin(elapsed * 43) * .18, 1, 1 + Math.cos(elapsed * 37) * .12);
  document.body.classList.toggle('boosting', boostFlames.visible);
  contactShadow.position.set(px, 0.066, pz);
  contactShadow.rotation.y = heading;
  moon.position.set(px - 80, 130, pz + 60);
  moon.target.position.set(px, 0, pz);
  moon.target.updateMatrixWorld();
  const fx = -Math.cos(heading);
  const fz = Math.sin(heading);
  const rx = -fz;
  const rz = fx;
  const sideLook=(keys.KeyE?1:0)-(keys.KeyQ?1:0)
  state.glance=state.cameraMode===1&&state.mode==='play'?THREE.MathUtils.damp(state.glance||0,sideLook,14,dt):0
  if (state.mode === 'title') {
    const angle = elapsed * 0.09 + 0.48;
    const distance=Math.max(6.5,5.8/camera.aspect)
    desiredCamera.set(px + Math.cos(angle) * distance, 2.25, pz + Math.sin(angle) * distance);
    desiredTarget.set(px, 0.85, pz);
  } else if (state.cameraMode === 1) {
    const portrait=model!==0&&camera.aspect<.78
    const seat=portrait?.405:.22, offset=portrait?.247:.36
    desiredCamera.set(px-fx*seat-rx*offset,1.27,pz-fz*seat-rz*offset);
    const yaw=state.glance*(state.glance>0?.97:.65)
    const forward=30*Math.cos(yaw),right=30*Math.sin(yaw)
    desiredTarget.set(px+fx*forward+rx*right,-5,pz+fz*forward+rz*right);
  } else {
    const side = state.cameraMode === 2 ? 3.8 : 0;
    const back = state.cameraMode === 2 ? 7.5 : 9.6;
    desiredCamera.set(px - fx * back + rx * side, state.cameraMode === 2 ? 3.0 : 4.0, pz - fz * back + rz * side);
    desiredTarget.set(px + fx * (6 + state.speed * 0.09), 1.75, pz + fz * (6 + state.speed * 0.09));
  }
  if (cameraSnap || (state.cameraMode === 1 && state.mode !== 'title')) {
    // Rigid cuts avoid two competing camera springs. Exposure still eases below.
    camera.position.copy(desiredCamera);
    lookTarget.copy(desiredTarget);
    cameraSnap = false;
  } else {
    camera.position.lerp(desiredCamera, 1 - Math.exp(-dt * (state.mode==="play"?12:4.5)));
    lookTarget.lerp(desiredTarget, 1 - Math.exp(-dt * (state.mode==="play"?17:6)));
  }
  camera.lookAt(lookTarget);
  if(state.mode==='title'){
    const portrait=innerWidth<=innerHeight
    camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.19,portrait?innerHeight*.24:0,innerWidth,innerHeight)
  }else if(camera.view?.enabled)camera.clearViewOffset()
  const targetFov = (state.cameraMode === 1 ? (camera.aspect<1?(model?98:92):70) : 56 + clamp(state.speed / 49, 0, 1) * 8) + (state.boosting ? 5 : 0);
  camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, dt);
  camera.updateProjectionMatrix();
  const targetExposure = [0.84, 0.88, 0.85][state.cameraMode];
  renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, targetExposure, 2.8, dt);
  scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, state.cameraMode === 1 ? 0.42 : 0.48, 2.8, dt);
}

function hudText(id,text){
  const node=$(id)
  if(node.textContent!==text)node.textContent=text
}
function updateHud() {
  hudText('pilot',assist?'G · 共驾 / '+cue:'G · 开启共驾')
  hudText('street',nearest.name)
  hudText('lap',`${Math.min(state.lap, 3)} / 3`)
  hudText('rank',`${state.rank} / 4`)
  $('nitro-fill').style.width = `${state.nitro}%`;
  hudText('nitro-value',`${Math.round(state.nitro)}%`)
  $('nitro-wrap').classList.toggle('active', state.boosting);
  hudText('time',formatTime(state.time))
  hudText('speed',String(Math.round(state.speed * 3.6)).padStart(3, '0'))
  hudText('gear',state.gear)
  hudText('rpm',String(Math.round(state.rpm / 50) * 50))
  const rpmRatio = clamp(state.rpm / 8000, 0, 1);
  $('rpm-fill').style.width = `${rpmRatio * 100}%`;
  $('rpm-fill').style.background = rpmRatio > 0.86 ? 'var(--red)' : rpmRatio > 0.70 ? 'var(--amber)' : 'var(--cyan)';
  hudText('score',formatScore(state.score))
  const drifting = state.slip > 10 && state.speed > 7;
  hudText('drift-angle',drifting ? `侧滑 ${Math.round(state.slip)}° · 连续 ${Math.round(state.comboDistance)} m · 蓄能中` : state.drafting ? '尾流加速 · 氮气蓄能中' : '保持抓地')
  const fx = -Math.cos(state.heading);
  const fz = Math.sin(state.heading);
  $('wrong-way').style.display = fx * nearest.tx + fz * nearest.tz < -0.35 && state.speed > 4 ? 'block' : 'none';
}
let chart
function drawMap() {
  const ctx = mapCtx;
  const w = map.width;
  const h = map.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(7,13,20,.7)';
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min((w - 44) / 556, (h - 36) / 824);
  const project = (x, z) => [w / 2 + x * scale, h / 2 + z * scale];
  if(!chart){
    chart=document.createElement('canvas')
    chart.width=w;chart.height=h
    const ink=chart.getContext('2d')
    ink.fillStyle='#233847'
    ink.strokeStyle='#364755'
    ink.lineWidth=1.8
    for(const [, , , ,points] of district.buildings){
      ink.beginPath()
      for(const point of points)ink.lineTo(...project(...point))
      ink.fill()
    }
    for(const road of district.roads){
      ink.beginPath()
      for(const point of road)ink.lineTo(...project(...point))
      ink.stroke()
    }
    ink.strokeStyle='#ff945a'
    ink.beginPath();ink.arc(...project(255,-389),11,0,Math.PI*2);ink.stroke()
    ink.strokeStyle = '#536671';
    ink.lineWidth = 12 * scale;
    ink.lineJoin = 'round';
    ink.beginPath();
    world.path.forEach((p, i) => { const [x, y] = project(p.x, p.z); if (i === 0) ink.moveTo(x, y); else ink.lineTo(x, y); });
    ink.closePath();
    ink.stroke();
    ink.strokeStyle = '#9ee9ff';
    ink.lineWidth = 2;
    ink.stroke();
  }
  ctx.drawImage(chart,0,0)

  for (const traffic of world.traffic) {
    const [x, y] = project(traffic.x, traffic.z);
    ctx.fillStyle = '#aeb8be';
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  for (const rival of race.rivals) {
    const [x, y] = project(rival.x, rival.z);
    ctx.fillStyle = '#ffc76a';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }
  const [x, y] = project(state.x, state.z);
  ctx.fillStyle = '#ff5964';
  ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c7d4dc';
  ctx.font = '18px "Microsoft YaHei"';
  ctx.fillText('交子大道', 12, 24);
  ctx.fillText('锦城大道', 12, h - 12);
}

let elapsed = 0;
let fps = 60;
let frames = 0;
let fpsTime = 0;
let renderScale = 1;
let qualityLocked = false;
let qualityTimer = 0;
function applyRenderScale() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25) * renderScale);
}
const clock = new THREE.Clock();
let accumulator = 0;
const STEP = 1 / 60;
function advance(dt, renderFrame = true) {
  state.climate=weather.label;state.grip=weather.grip
  elapsed += dt;
  frames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) { fps = frames / fpsTime; frames = 0; fpsTime = 0; }
  qualityTimer += dt;
  if (!qualityLocked && qualityTimer >= 1) {
    qualityTimer = 0;
    const oldScale = renderScale;
    if (state.mode === 'play' && fps < 45) renderScale = Math.max(.66, renderScale - .12);
    else if (fps > 53) renderScale = Math.min(1, renderScale + .05);
    if (oldScale !== renderScale) applyRenderScale();
  }
  let simulated=0
  if (state.mode === 'play') {
    accumulator += dt;
    while (accumulator >= STEP) {
      syncPreviousPose();
      if (routeDrive.active) {
        routeDrive.progress = (routeDrive.progress + routeDrive.speed * STEP / routeLength) % 1;
        applyRoutePose(routeDrive.progress, routeDrive.lane, routeDrive.speed);
      } else {
        physics(STEP);
      }
      world.updateTraffic(STEP, state);
      race.update(STEP);
      simulated+=STEP
      accumulator -= STEP;
      if (state.mode !== 'play') { accumulator = 0; break; }
    }
  } else if (state.mode === 'title') {
    world.updateTraffic(dt * 0.45, state);
    race.update(dt * 0.45);
    simulated=dt*.45
  }
  if(renderFrame && simulated){
    world.presentTraffic(simulated,state)
    race.present(state)
  }
  updateCarAndCamera(dt, elapsed);
  smoke.update(dt);
  if(renderFrame && state.mode==="play"){
    updateHud()
    if(!assist && state.cameraMode!==1 && frames%3===0)drawMap()
  }
  if (state.messageTimer > 0) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) $('message').style.opacity = '0';
  }
  if(renderFrame) audio.update(state.rpm, state.speed, state.slip, state.mode === 'play',state.throttle,state.cameraMode===1,state.gear,state.boosting);
  if (renderFrame) {
    // Keep full-rate shadows on fast GPUs; on slower devices update at 15–30 Hz
    // rather than sacrificing vehicle control or camera smoothness.
    renderer.shadowMap.needsUpdate = fps >= 55 || frames % 3 === 0;
    weather.update(dt,camera)
    cabin(state,model,assist,cue)
    pilot.draw(state,assist,cue)
    document.body.classList.toggle('seated',state.cameraMode===1 && state.mode!=='title')
    document.body.classList.toggle('guided',assist && state.mode==='play')
    renderer.render(scene, camera);
  }
}
let lastRender=-Infinity
renderer.setAnimationLoop(now => {
  if (document.hidden) { clock.getDelta(); return; }
  if(state.mode!=='play' && now-lastRender<(state.mode==='title'?31:65))return
  lastRender=now
  const dt = Math.min(clock.getDelta(), 0.1);
  advance(dt);
});
resetRun();
camera.position.set(state.x + 8, 3.5, state.z + 8);
renderer.render(scene, camera);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  applyRenderScale();
});
const gl = renderer.getContext();
const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
window.__gameProbe = () => ({
  mode: state.mode,
  x: state.x, z: state.z, heading: state.heading,
  speedKmh: state.speed * 3.6, slip: state.slip,
  lap: state.lap, score: state.score, time: state.time,
  trackIndex: state.trackIndex, progress: nearest.progress, lapsDone: state.lapsDone,
  steer: state.steer,glance:state.glance,
  inputs: { W: !!keys.KeyW, A: !!keys.KeyA, S: !!keys.KeyS, D: !!keys.KeyD, Space: !!keys.Space, Shift: !!(keys.ShiftLeft || keys.ShiftRight) },
  nearestDistance: nearest.distance,
  cruise,pilot:pilot.status,weather:weather.label,voice:audio.voice,routeLength,model,assist,cue,cameraMode: state.cameraMode, muted: state.muted, routeFollowing: routeDrive.active,
  cameraPosition: camera.position.toArray(), cameraQuaternion: camera.quaternion.toArray(),
  rpm: state.rpm, collisions: state.collisions,
  nitro: state.nitro, boosting: state.boosting, rank: state.rank,
  nearMisses: state.nearMisses, drafting: state.drafting, draftTime: state.draftTime,
  rivals: race.rivals.map((rival) => ({ x: rival.x, z: rival.z, speed: rival.speed, distance: rival.distance, boosting: rival.boosting })),
  fps: Math.round(fps), renderScale: Number(renderScale.toFixed(2)), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
  renderer: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'unknown',
  boostSound:audio.rush?.gain.value??0,audioLayers:audio.layers.map(l=>l.volume.gain.value),audioState: audio.context?.state || 'not-started',
  masterGain: audio.master?.gain.value ?? 0,
  exposure: renderer.toneMappingExposure,
  environment: scene.environmentIntensity,
  headlightsOn: true,
  streetLife: world.stats,
  streetLifeMotion: world.sampleLife(),
});
window.__gameTest = {
  start: startGame,
  pause: pauseGame,
  resume: resumeGame,
  finish: () => finishRun(true),
  timeout: () => { state.time = 0.02; },
  setCamera: (mode) => { state.cameraMode = clamp(mode, 0, 2); cameraSnap = true; },
  startRouteFollow: (progress, lane = 0, speed = 16) => {
    Object.assign(routeDrive, { active: true, progress, lane, speed });
    applyRoutePose(progress, lane, speed);
    syncPreviousPose();
    accumulator = 0;
    cameraSnap = true;
  },
  stopRouteFollow: () => { routeDrive.active = false; },
  setKey: (code, pressed) => { keys[code] = pressed; },
  setNitro: (value) => { state.nitro = clamp(value, 0, 100); },
  setVelocity: (forward, lateral = 0) => {
    const fx = -Math.cos(state.heading), fz = Math.sin(state.heading);
    const rx = -fz, rz = fx;
    state.vx = fx * forward + rx * lateral;
    state.vz = fz * forward + rz * lateral;
    state.speed = Math.hypot(state.vx, state.vz);
  },
  setRivalDistance: (index, distance) => { if (race.rivals[index]) race.rivals[index].distance = distance; },
  step: (dt = STEP, renderFrame = true) => advance(clamp(dt, 0, 0.05), renderFrame),
  reset: resetToRoad,
  setRenderScale: (value = 1) => {
    renderScale = clamp(value, 0.5, 1.5);
    qualityLocked = true;
    applyRenderScale();
  },
  routePose: (progress, lane = 0, forward = 18) => {
    routeDrive.active = false;
    applyRoutePose(progress, lane, forward);
    syncPreviousPose();
    accumulator = 0;
    return { x: state.x, z: state.z, heading: state.heading, progress: nearest.progress };
  },
  setPose: (x, z, heading = state.heading) => {
    Object.assign(state, { x, z, heading, vx: 0, vz: 0, speed: 0, slip: 0 });
    world.nearest(x, z, state.trackIndex, nearest);
    state.trackIndex = nearest.index;
    state.previousProgress = nearest.progress;
    syncPreviousPose();
    camera.position.set(x + Math.cos(heading) * 9, 4, z - Math.sin(heading) * 9);
    lookTarget.set(x, .85, z);
  },
};
window.__GAME_READY__ = true;
$('start-btn').disabled = false;
$('start-btn').textContent = '启动引擎';
}

$('start-btn').disabled = true;
$('start-btn').textContent = '正在载入高精度城市';
initGame().catch((error) => {
  console.error('Game initialization failed:', error);
  $('fatal').style.display = 'grid';
  $('fatal').querySelector('p').textContent = '高精度车辆、人物或街景材质未能载入。请通过本地预览打开，并确认 models、animations、textures 与页面一起部署。';
});
