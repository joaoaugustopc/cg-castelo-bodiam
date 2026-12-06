import * as THREE from 'three';

export function isFloorNormal(normal, maxSlopeDegrees = 50) {
   return normal.y >= Math.cos(THREE.MathUtils.degToRad(maxSlopeDegrees));
}

export function damp(current, target, smoothTime, dt) {
   if (smoothTime <= 0) return target;
   return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-dt / smoothTime));
}
