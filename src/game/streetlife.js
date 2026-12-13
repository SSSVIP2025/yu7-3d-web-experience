import * as THREE from 'three';
import { JIAOZI_RING } from './cityscape.js';
import { createVehicleFleet, createPedestrianInstance } from './assets.js';
import { pathPose } from './path.js';

const TAU = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const paints = [0xb8c2c9, 0x243e59, 0x6f1e2e, 0x31473e, 0x807a71, 0x20272f, 0xc69b3c, 0xd7d9d4];

function createTraffic(world, path, rand, assets) {
  const traffic = [];
  const pathLength = path.length * 4;
  const specs = Array.from({ length: 11 }, (_, i) => ({
    index: i, isSUV: i % 4 === 2,
    progress: 0.075 + i / 11 * 0.87,
    speed: 7.4 + rand() * 4.2,
    reverse: i % 2 === 1,
    lane: i % 2 === 1 ? -6.2 : 5.7,
  }));
  const fleets = [];
  for (const isSUV of [false, true]) {
    const typed = specs.filter((spec) => spec.isSUV === isSUV);
    const fleet = createVehicleFleet(world, isSUV ? assets.vehicles.gclass : assets.vehicles.su7, typed.length, {
      length: isSUV ? 4.82 : 4.98,
      colors: typed.map((spec) => paints[spec.index % paints.length]),
    });
    fleets.push(fleet);
    typed.forEach((spec, index) => {
      traffic.push({
        ...spec, start:spec.progress, group: fleet.groups[index],
        radius: isSUV ? 2.75 : 2.65,
        x: 0, z: 0, pathLength, pose: {},
      });
    });
  }
  traffic.sort((a, b) => a.index - b.index);
  return { traffic, sync: () => fleets.forEach((fleet) => fleet.sync()), drawCalls: fleets.reduce((sum, fleet) => sum + fleet.drawCalls, 0) };
}

function createPedestrians(world, path, rand, assets) {
  const walkers = [];
  const count = 58;
  const parasol=new THREE.SphereGeometry(.57,12,5,0,TAU,0,1.34)
  parasol.scale(1,.5,1)
  const stem=new THREE.CylinderGeometry(.009,.009,.91,6)
  const handle=new THREE.MeshStandardMaterial({color:0x313747})
  const fabrics=[0xe8604e,0xe6a530,0x305f93,0x565680].map(color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide}))

  for (let i = 0; i < count; i++) {
    const character = createPedestrianInstance(assets.people, i);
    world.add(character.root);
    const umbrella=new THREE.Group()
    umbrella.add(new THREE.Mesh(parasol,fabrics[i%4]))
    const stick=new THREE.Mesh(stem,handle);stick.position.set(.23,-.24,0)
    umbrella.add(stick);umbrella.position.set(.05,1.82+(i%7)*.025,-.09)
    character.root.add(umbrella)
    walkers.push({
      umbrella,
      ...character,
      progress: rand(),
      speed: character.walking ? 1.05 + rand() * 0.51 : 0,
      direction: i % 2 ? 1 : -1,
      offset: (i % 4 < 2 ? 1 : -1) * (20.0 + rand() * 2.2),
      ring: i >= 50,
      ringAngle: rand() * TAU,
      ringRadius: 47.0 + rand() * 4.8,
    });
  }
  function update(dt, focus) {
    for (const person of walkers) {
      let x, z, tx, tz;
      person.umbrella.visible=focus?.climate==='雨夜'||focus?.climate==='冰雹'
      if (person.ring) {
        person.ringAngle = (person.ringAngle + person.direction * person.speed * dt / person.ringRadius + TAU) % TAU;
        x = JIAOZI_RING.x + Math.cos(person.ringAngle) * person.ringRadius;
        z = JIAOZI_RING.z + Math.sin(person.ringAngle) * person.ringRadius;
        tx = -Math.sin(person.ringAngle) * person.direction;
        tz = Math.cos(person.ringAngle) * person.direction;
      } else {
        person.progress = (person.progress + person.direction * person.speed * dt / (path.length * 4) + 1) % 1;
        const p = pathPose(path,person.progress,0,false,person.pose??={});
        x = p.x - p.tz * person.offset;
        z = p.z + p.tx * person.offset;
        tx = p.tx * person.direction;
        tz = p.tz * person.direction;
      }
      person.root.position.set(x, person.ring ? JIAOZI_RING.deckY + 0.08 + Math.sin(person.ringAngle*2)*.18 : 0.075, z);
      // Mixamo walking clips face local -Z; align that forward axis with travel.
      person.root.rotation.y = Math.atan2(tx, tz) + Math.PI;
      person.root.visible = !focus || Math.hypot(x - focus.x, z - focus.z) < 105;
      if (person.root.visible) person.mixer.update(dt * (person.walking ? person.speed / 1.34 : 0.7));
    }
  }
  let hips;
  walkers[1].root.traverse((object) => { if (!hips && object.isBone && /Hips/i.test(object.name)) hips = object; });
  return {
    update, count,
    sample: () => walkers[1].root.position.toArray(),
    boneSample: () => hips?.quaternion.toArray() || [],
  };
}

function createCyclists(world, path, rand) {
  const count = 14;
  const riders = Array.from({ length: count }, (_, i) => ({
    progress: (i + 0.35) / count,
    speed: 3.6 + rand() * 1.6,
    direction: i % 2 ? 1 : -1,
    offset: i % 2 ? 13.1 : -13.1,
    phase: rand() * TAU,
  }));
  const metal = new THREE.MeshStandardMaterial({ color: 0x91b7bd, metalness: 0.75, roughness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x151a1e, roughness: 0.75 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc99879, roughness: 0.85 });
  const parts = {
    wheels: new THREE.InstancedMesh(new THREE.TorusGeometry(0.38, 0.035, 5, 14), dark, count * 2),
    frames: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 5), metal, count * 4),
    bodies: new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.39, 3, 6), cloth, count),
    heads: new THREE.InstancedMesh(new THREE.SphereGeometry(0.125, 8, 6), skin, count),
    limbs: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.043, 0.05, 1, 5), cloth, count * 4),
  };
  for (let i = 0; i < count; i++) parts.bodies.setColorAt(i, new THREE.Color([0xe2b64d, 0x6e99b5, 0xb5534e, 0xcbd2ce][i % 4]));
  Object.values(parts).forEach((part) => { part.frustumCulled = false; world.add(part); });
  const dummy = new THREE.Object3D();
  const direction = new THREE.Vector3();
  function local(x, z, yaw, lx, y, lz, out) {
    return out.set(x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz);
  }
  function bar(mesh, index, start, end) {
    direction.subVectors(end, start);
    const length = direction.length();
    dummy.position.copy(start).add(end).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(Y_AXIS, direction.multiplyScalar(1 / Math.max(length, 1e-6)));
    dummy.scale.set(1, length, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  // Reuse the small vector set for every rider; no per-frame geometry or vector churn.
  const rear = new THREE.Vector3(), front = new THREE.Vector3(), crank = new THREE.Vector3();
  const seat = new THREE.Vector3(), handle = new THREE.Vector3();
  const hipL = new THREE.Vector3(), hipR = new THREE.Vector3(), footL = new THREE.Vector3(), footR = new THREE.Vector3();
  const handL = new THREE.Vector3(), handR = new THREE.Vector3(), shoulderL = new THREE.Vector3(), shoulderR = new THREE.Vector3();
  function update(dt, time) {
    for (let i = 0; i < count; i++) {
      const rider = riders[i];
      rider.progress = (rider.progress + rider.direction * rider.speed * dt / (path.length * 4) + 1) % 1;
      const p = pathPose(path,rider.progress,0,false,rider.pose??={});
      const x = p.x - p.tz * rider.offset;
      const z = p.z + p.tx * rider.offset;
      const yaw = Math.atan2(p.tx * rider.direction, p.tz * rider.direction);
      for (let w = 0; w < 2; w++) {
        local(x, z, yaw, 0, 0.43, w ? -0.62 : 0.62, dummy.position);
        dummy.rotation.set(0, yaw + Math.PI / 2, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        parts.wheels.setMatrixAt(i * 2 + w, dummy.matrix);
      }
      local(x, z, yaw, 0, 0.43, -0.62, rear);
      local(x, z, yaw, 0, 0.43, 0.62, front);
      local(x, z, yaw, 0, 0.58, -0.05, crank);
      local(x, z, yaw, 0, 0.98, -0.28, seat);
      local(x, z, yaw, 0, 1.02, 0.48, handle);
      bar(parts.frames, i * 4, rear, seat);
      bar(parts.frames, i * 4 + 1, seat, crank);
      bar(parts.frames, i * 4 + 2, crank, front);
      bar(parts.frames, i * 4 + 3, seat, handle);
      local(x, z, yaw, 0, 1.32, -0.20, dummy.position);
      dummy.rotation.set(-0.30, yaw, 0, 'YXZ'); dummy.scale.setScalar(1); dummy.updateMatrix(); parts.bodies.setMatrixAt(i, dummy.matrix);
      local(x, z, yaw, 0, 1.73, -0.07, dummy.position);
      dummy.rotation.set(0, yaw, 0); dummy.updateMatrix(); parts.heads.setMatrixAt(i, dummy.matrix);
      const pedal = Math.sin(time * 6 + rider.phase) * 0.18;
      local(x, z, yaw, -0.12, 1.06, -0.22, hipL);
      local(x, z, yaw, 0.12, 1.06, -0.22, hipR);
      local(x, z, yaw, -0.13, 0.58, 0.04 + pedal, footL);
      local(x, z, yaw, 0.13, 0.58, 0.04 - pedal, footR);
      local(x, z, yaw, -0.15, 1.48, -0.06, shoulderL);
      local(x, z, yaw, 0.15, 1.48, -0.06, shoulderR);
      local(x, z, yaw, -0.18, 1.02, 0.48, handL);
      local(x, z, yaw, 0.18, 1.02, 0.48, handR);
      bar(parts.limbs, i * 4, hipL, footL);
      bar(parts.limbs, i * 4 + 1, hipR, footR);
      bar(parts.limbs, i * 4 + 2, shoulderL, handL);
      bar(parts.limbs, i * 4 + 3, shoulderR, handR);
    }
    Object.values(parts).forEach((part) => { part.instanceMatrix.needsUpdate = true; });
  }
  const sampleMatrix = new THREE.Matrix4();
  return { update, count, sample: () => { parts.wheels.getMatrixAt(0, sampleMatrix); return sampleMatrix.elements.slice(12, 15); } };
}

export function createStreetLife(world, path, rand, assets) {
  const trafficSystem = createTraffic(world, path, rand, assets);
  const traffic = trafficSystem.traffic;
  const pedestrians = createPedestrians(world, path, rand, assets);
  const cyclists = createCyclists(world, path, rand);
  let time = 0;
  function update(dt, focus) {
    time += dt;
    for (const car of traffic) {
      car.progress = (car.progress + (car.reverse ? -1 : 1) * car.speed * dt / car.pathLength + 1) % 1;
      const pose = pathPose(path, car.progress, car.lane, car.reverse, car.pose);
      car.group.position.set(pose.x, 0.025, pose.z);
      car.group.rotation.y = pose.yaw;
      car.group.visible = !focus || Math.hypot(pose.x - focus.x, pose.z - focus.z) < 175;
      car.x = pose.x; car.z = pose.z;
    }
  }
  function present(dt,focus){
    trafficSystem.sync();
    pedestrians.update(dt, focus);
    cyclists.update(dt, time);
  }
  update(0);present(0);
  return {
    traffic,present,
    update,
    stats: { pedestrians: pedestrians.count, cyclists: cyclists.count, trafficVehicles: traffic.length },
    sample: () => ({ pedestrian: pedestrians.sample(), pedestrianBone: pedestrians.boneSample(), cyclist: cyclists.sample(), vehicle: [traffic[0].x, traffic[0].z] }),
  };
}
