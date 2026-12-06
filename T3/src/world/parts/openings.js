import * as THREE from 'three';
import { CONFIG } from '../../core/config.js';
import { archCutters, intersect, operand } from './csg.js';

const OUTSIDE = 0.2;

export function arrowSlitCutters({ base: [x, y, z], yaw = 0, depth = CONFIG.world.castle.arrowSlit.depth }) {
   const { width, height, segments } = CONFIG.world.castle.arrowSlit;
   const normalX = Math.sin(yaw);
   const normalZ = Math.cos(yaw);
   const along = OUTSIDE - (depth + OUTSIDE) / 2;
   return archCutters({
      width,
      height,
      depth: depth + OUTSIDE,
      base: [x + normalX * along, y, z + normalZ * along],
      yaw,
      segments,
   });
}

export function pointedArchCutters({ width, springHeight, radius, depth, faceZ, bottom }) {
   const centerZ = faceZ + OUTSIDE - (depth + OUTSIDE) / 2;
   const length = depth + OUTSIDE;
   const box = operand(new THREE.BoxGeometry(width, springHeight - bottom, length), [0, (bottom + springHeight) / 2, centerZ]);
   const offset = radius - width / 2;
   const cylinder = (x) => operand(new THREE.CylinderGeometry(radius, radius, length, 24).rotateX(Math.PI / 2), [x, springHeight, centerZ]);
   return [box, intersect(cylinder(offset), cylinder(-offset))];
}

export function pointedArchRise({ width, radius }) {
   const offset = radius - width / 2;
   return Math.sqrt(radius * radius - offset * offset);
}
