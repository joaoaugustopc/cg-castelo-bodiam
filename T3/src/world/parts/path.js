import * as THREE from 'three';
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { addBox } from './primitives.js';

export function createDirtPath({ length, width, ruts = true } = {}) {
   const group = new THREE.Group();
   const { thickness, rutSpacing, rutWidth, rutThickness } = CONFIG.world.buildings.path;

   addBox(group, MATERIALS.dirt, [length, thickness, width], [0, thickness / 2, 0]).userData.receiveOnly = true;

   if (ruts) {
      const rutGeometry = new THREE.BoxGeometry(length, rutThickness, rutWidth);
      for (const side of [-1, 1]) {
         const rut = new THREE.Mesh(rutGeometry, MATERIALS.dirtDark);
         rut.userData.receiveOnly = true;
         rut.position.set(0, thickness + rutThickness / 2, (side * rutSpacing) / 2);
         group.add(rut);
      }
   }

   return group;
}

export function createDirtFloor({ width, depth } = {}) {
   const { thickness } = CONFIG.world.buildings.path;
   const { wallThickness } = CONFIG.world.buildings;

   const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width - wallThickness, thickness, depth - wallThickness),
      MATERIALS.dirt
   );
   floor.position.y = thickness / 2;
   floor.userData.receiveOnly = true;
   return floor;
}
