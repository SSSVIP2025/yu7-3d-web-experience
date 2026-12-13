import * as THREE from 'three';
import { createVehicleFleet } from './assets.js';
import { pathPose } from './path.js';

const clamp = THREE.MathUtils.clamp;

export function createRace(world) {
  const path = world.path;
  const pathLength = path.length * 4;
  const configs = [
    { name: '凌峰', paint: 0x286b9d, skill: .96, lane: -2.2 },
    { name: '陈骁', paint: 0xd3d5d1, skill: 1.01, lane: 1.0 },
    { name: '老周', paint: 0xc44a35, skill: 1.055, lane: 3.4 },
  ];
  const su7Fleet = createVehicleFleet(world.group, world.assets.vehicles.su7, 2, {
    length: 4.98, colors: [configs[0].paint, configs[2].paint],
  });
  const gclassFleet = createVehicleFleet(world.group, world.assets.vehicles.gclass, 1, {
    length: 4.82, colors: [configs[1].paint],
  });
  const groups = [su7Fleet.groups[0], gclassFleet.groups[0], su7Fleet.groups[1]];
  const rivals = configs.map((config, index) => ({
    ...config, group: groups[index], index, distance: 10 + index * 7, speed: 0,
    x: 0, z: 0, radius: 2.7, nearMissCooldown: 0, finished: false,
    currentPose: {}, aheadPose: {},
  }));
  let time = 0;
  function update(dt) {
    time += dt;
    for (const rival of rivals) {
      const current = pathPose(path, rival.distance / pathLength, rival.lane, false, rival.currentPose);
      const ahead = pathPose(path, (rival.distance + 18) / pathLength, rival.lane, false, rival.aheadPose);
      const bend = Math.acos(clamp(current.tx * ahead.tx + current.tz * ahead.tz, -1, 1));
      const straight = bend < .035;
      const boosting = straight && rival.speed > 17 && Math.sin(time * .42 + rival.index * 2.1) > .48;
      const target = clamp((25.5 - bend * 35) * rival.skill + (boosting ? 4.5 : 0), 10.5, 31.5);
      const rate = rival.speed < target ? (boosting ? 8.8 : 5.7) : 11.5;
      rival.speed = THREE.MathUtils.damp(rival.speed, target, rate / Math.max(8, Math.abs(target - rival.speed)), dt);
      rival.distance += rival.speed * dt;
      rival.finished = rival.distance >= pathLength * 3;
      rival.x = current.x; rival.z = current.z;
      rival.group.position.set(current.x, .03, current.z);
      rival.group.rotation.y = current.yaw;
      rival.group.rotation.z = THREE.MathUtils.damp(rival.group.rotation.z, bend * .035 * (rival.index % 2 ? 1 : -1), 4, dt);
      rival.boosting = boosting;
    }
  }
  function present(focus){
    for(const r of rivals)r.group.visible=!focus||Math.hypot(r.x-focus.x,r.z-focus.z)<220
    su7Fleet.sync();
    gclassFleet.sync();
  }
  function reset() {
    time = 0;
    rivals.forEach((rival, index) => {
      rival.distance = 10 + index * 7;
      rival.group.rotation.set(0,0,0);
      rival.speed = 0;
      rival.finished = false;
      rival.nearMissCooldown = 0;
    });
    update(0);present();
  }
  function playerDistance(lapsDone, progress) {
    return lapsDone * pathLength + progress * pathLength;
  }
  function rank(lapsDone, progress) {
    const player = playerDistance(lapsDone, progress);
    return 1 + rivals.filter((rival) => rival.distance > player).length;
  }
  reset();
  return { rivals, update, present, reset, rank, playerDistance, pathLength };
}
