import * as THREE from 'three';
import { mergeGeometries } from '../../../build/jsm/utils/BufferGeometryUtils.js';
import { MATERIALS } from '../world/materials.js';
import { applyBoxUV, scaleUV, swapUV } from '../world/uvProjection.js';
import { CONFIG } from '../core/config.js';

function vaneGeometry({ length, height, thickness }, shaftRadius, angle, tailZ) {
   const shape = new THREE.Shape([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(length, 0),
      new THREE.Vector2(length, height),
      new THREE.Vector2(length * 0.4, height),
   ]);
   const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
   geometry.translate(0, 0, -thickness / 2);
   geometry.rotateY(-Math.PI / 2);
   geometry.translate(0, shaftRadius, tailZ - length);
   geometry.rotateZ(angle);
   return geometry;
}

let shared = null;

function sharedGeometries() {
   if (shared) return shared;
   const { length, shaftRadius, headLength, headRadius, ferruleLength, ferruleRadius, vane, nock } = CONFIG.bolt;

   const woodTile = CONFIG.textures.shieldPlanks.tile;
   const shaft = scaleUV(swapUV(new THREE.CylinderGeometry(shaftRadius, shaftRadius, length - headLength, 6)), (length - headLength) / woodTile, (2 * Math.PI * shaftRadius) / woodTile);
   shaft.rotateX(Math.PI / 2);
   shaft.translate(0, 0, headLength + (length - headLength) / 2);

   const head = new THREE.ConeGeometry(headRadius, headLength, 4);
   head.rotateX(-Math.PI / 2);
   head.rotateZ(Math.PI / 4);
   head.translate(0, 0, headLength / 2);
   const ferrule = new THREE.CylinderGeometry(ferruleRadius, ferruleRadius, ferruleLength, 8);
   ferrule.rotateX(Math.PI / 2);
   ferrule.translate(0, 0, headLength + ferruleLength / 2);
   const nockGeometry = new THREE.BoxGeometry(shaftRadius * 2.2, shaftRadius * 2.2, nock);
   nockGeometry.translate(0, 0, length - nock / 2);
   const iron = applyBoxUV(mergeGeometries([head, ferrule, nockGeometry].map((g) => g.toNonIndexed())), CONFIG.textures.weapon.ironTile);

   const tailZ = length - vane.tailGap;
   const lead = vaneGeometry(vane, shaftRadius, 0, tailZ);
   const others = mergeGeometries([1, 2].map((k) => vaneGeometry(vane, shaftRadius, (k * Math.PI * 2) / 3, tailZ)));

   shared = { shaft, iron, lead, others };
   return shared;
}

export function createBolt() {
   const { shaft, iron, lead, others } = sharedGeometries();
   const group = new THREE.Group();
   for (const [geometry, material] of [[shaft, MATERIALS.boltShaft], [iron, MATERIALS.iron], [lead, MATERIALS.featherLead], [others, MATERIALS.feather]]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      group.add(mesh);
   }
   return group;
}
