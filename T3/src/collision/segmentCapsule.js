import * as THREE from 'three';

const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _r = new THREE.Vector3();
const _c1 = new THREE.Vector3();
const _c2 = new THREE.Vector3();
const EPSILON = 1e-9;

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function closestSegmentSegment(p1, q1, p2, q2, out = { distanceSq: 0, s: 0, t: 0 }) {
   _d1.subVectors(q1, p1);
   _d2.subVectors(q2, p2);
   _r.subVectors(p1, p2);
   const a = _d1.lengthSq();
   const e = _d2.lengthSq();
   const f = _d2.dot(_r);
   let s;
   let t;
   if (a <= EPSILON && e <= EPSILON) {
      s = 0;
      t = 0;
   } else if (a <= EPSILON) {
      s = 0;
      t = clamp01(f / e);
   } else {
      const c = _d1.dot(_r);
      if (e <= EPSILON) {
         t = 0;
         s = clamp01(-c / a);
      } else {
         const b = _d1.dot(_d2);
         const denom = a * e - b * b;
         s = denom > EPSILON ? clamp01((b * f - c * e) / denom) : 0;
         t = (b * s + f) / e;
         if (t < 0) {
            t = 0;
            s = clamp01(-c / a);
         } else if (t > 1) {
            t = 1;
            s = clamp01((b - c) / a);
         }
      }
   }
   _c1.copy(p1).addScaledVector(_d1, s);
   _c2.copy(p2).addScaledVector(_d2, t);
   out.distanceSq = _c1.distanceToSquared(_c2);
   out.s = s;
   out.t = t;
   return out;
}

const _closest = { distanceSq: 0, s: 0, t: 0 };

export function segmentHitsCapsule(from, to, radius, capsule) {
   closestSegmentSegment(from, to, capsule.start, capsule.end, _closest);
   const reach = radius + capsule.radius;
   return _closest.distanceSq <= reach * reach ? _closest.s : -1;
}
