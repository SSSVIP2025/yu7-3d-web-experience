import * as THREE from 'three';

// Shared by traffic, rivals and cinematic driving. The optional output object
// keeps fixed-step updates allocation-free.
export function pathPose(path, progress, lane = 0, reverse = false, out = {}) {
  const f = ((progress % 1 + 1) % 1) * path.length;
  const i = Math.floor(f) % path.length;
  const j = (i + 1) % path.length;
  const t = f - Math.floor(f);
  const a = path[i], b = path[j];
  let tx = THREE.MathUtils.lerp(a.tx, b.tx, t);
  let tz = THREE.MathUtils.lerp(a.tz, b.tz, t);
  const length = Math.hypot(tx, tz) || 1;
  tx /= length; tz /= length;
  const direction = reverse ? -1 : 1;
  out.x = THREE.MathUtils.lerp(a.x, b.x, t) - tz * lane;
  out.z = THREE.MathUtils.lerp(a.z, b.z, t) + tx * lane;
  out.tx = tx * direction;
  out.tz = tz * direction;
  out.yaw = Math.atan2(out.tz, -out.tx);
  return out;
}
