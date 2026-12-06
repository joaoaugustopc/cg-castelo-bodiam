import * as THREE from 'three';
import { Water } from '../../../../build/jsm/objects/Water.js';
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { addBox } from './primitives.js';
import { carve, operand, unite } from './csg.js';

export function createWater({ size, normals }) {
   const cfg = CONFIG.water;
   const water = new Water(new THREE.PlaneGeometry(size, size), {
      textureWidth: cfg.textureSize,
      textureHeight: cfg.textureSize,
      waterNormals: normals,
      sunDirection: new THREE.Vector3(0, 1, 0),
      sunColor: 0xffffff,
      waterColor: new THREE.Color(cfg.color),
      distortionScale: cfg.distortionScale,
      alpha: cfg.alpha,
      fog: true,
   });
   water.material.uniforms.size.value = cfg.size;
   water.material.userData.shader = 'water';
   water.material.name = 'water';
   water.rotation.x = -Math.PI / 2;
   water.userData.dynamic = true;
   return water;
}

export function createFoundation({ rects, circles, bottom }) {
   const height = -bottom;
   const { cornerTowerSegments } = CONFIG.world.castle;
   const parts = [
      ...rects.map(({ x, z, width, depth }) => operand(new THREE.BoxGeometry(width, height, depth), [x, bottom / 2, z])),
      ...circles.map(({ x, z, radius }) => operand(new THREE.CylinderGeometry(radius, radius, height, cornerTowerSegments), [x, bottom / 2, z])),
   ];
   return unite(parts, MATERIALS.foundation, { simpleCollision: true });
}

export function createCourtyardLawn({ width, depth }) {
   const group = new THREE.Group();
   const { pathLift } = CONFIG.world.exterior;
   const thickness = 0.2;
   addBox(group, MATERIALS.ground, [width, thickness, depth], [0, pathLift - thickness / 2, 0]);
   return group;
}

export function createArchBridge({ length, width, waterLevel }) {
   const group = new THREE.Group();
   const { pathLift, foundationSink } = CONFIG.world.exterior;
   const { archRadius, archCount, archSegments, parapetHeight, parapetThickness } = CONFIG.world.exterior.bridge;

   const bottom = waterLevel - foundationSink;
   const deckHeight = pathLift - bottom;
   const deck = operand(new THREE.BoxGeometry(width, deckHeight, length), [0, bottom + deckHeight / 2, length / 2]);

   const spacing = length / archCount;
   const arches = [];
   for (let i = 0; i < archCount; i++) {
      const geometry = new THREE.CylinderGeometry(archRadius, archRadius, width + 1, archSegments);
      arches.push(operand(geometry, [0, waterLevel, spacing * (i + 0.5)], [0, 0, Math.PI / 2]));
   }
   group.add(carve(deck, arches, [MATERIALS.stone, MATERIALS.stoneDark]));
   const paving = CONFIG.textures.floorThickness;
   addBox(group, MATERIALS.floor, [width - 2 * parapetThickness, paving, length], [0, pathLift + paving / 2, length / 2]).userData.receiveOnly = true;

   for (const side of [-1, 1]) {
      addBox(group, MATERIALS.stoneLight, [parapetThickness, parapetHeight, length],
         [side * (width / 2 - parapetThickness / 2), pathLift + parapetHeight / 2, length / 2]);
   }
   return group;
}

export function createOctagonIsland({ radius, waterLevel }) {
   const { foundationSink } = CONFIG.world.exterior;
   const { slope } = CONFIG.world.exterior.octagon;
   const height = -(waterLevel - foundationSink);
   const geometry = new THREE.CylinderGeometry(radius, radius + slope, height, 8, 1, false, Math.PI / 8);
   const island = new THREE.Mesh(geometry, [MATERIALS.sand, MATERIALS.ground, MATERIALS.ground]);
   island.position.y = -height / 2;
   return island;
}

export function octagonApothem(radius) {
   return radius * Math.cos(Math.PI / 8);
}

export function createCauseway({ length, width, waterLevel }) {
   const { foundationSink } = CONFIG.world.exterior;
   const height = -(waterLevel - foundationSink);
   const { sand, ground } = MATERIALS;
   const causeway = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), [sand, sand, ground, sand, sand, sand]);
   causeway.position.set(0, -height / 2, length / 2);
   return causeway;
}

export function createBanks({ inner, outer, waterLevel }) {
   const group = new THREE.Group();
   const { foundationSink } = CONFIG.world.exterior;
   const height = -(waterLevel - foundationSink);
   const { sand, ground } = MATERIALS;
   const materials = [sand, sand, ground, sand, sand, sand];

   const slab = (x0, x1, z0, z1) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, height, z1 - z0), materials);
      mesh.position.set((x0 + x1) / 2, -height / 2, (z0 + z1) / 2);
      group.add(mesh);
   };
   slab(outer.minX, outer.maxX, inner.maxZ, outer.maxZ);
   slab(outer.minX, outer.maxX, outer.minZ, inner.minZ);
   slab(inner.maxX, outer.maxX, inner.minZ, inner.maxZ);
   slab(outer.minX, inner.minX, inner.minZ, inner.maxZ);
   return group;
}

export function createBoundaryFence({ rect, height }) {
   const group = new THREE.Group();
   const thickness = 1;
   const width = rect.maxX - rect.minX;
   const depth = rect.maxZ - rect.minZ;
   const centerX = (rect.minX + rect.maxX) / 2;
   const centerZ = (rect.minZ + rect.maxZ) / 2;
   const sides = [
      [[width, height, thickness], [centerX, height / 2, rect.maxZ]],
      [[width, height, thickness], [centerX, height / 2, rect.minZ]],
      [[thickness, height, depth], [rect.maxX, height / 2, centerZ]],
      [[thickness, height, depth], [rect.minX, height / 2, centerZ]],
   ];
   for (const [size, at] of sides) addBox(group, MATERIALS.ground, size, at).visible = false;
   return group;
}

export function createSandPath({ length, width }) {
   const { pathLift } = CONFIG.world.exterior;
   const thickness = 0.1;
   const path = new THREE.Mesh(new THREE.BoxGeometry(width, thickness, length), MATERIALS.sand);
   path.position.set(0, pathLift - thickness / 2, length / 2);
   path.userData.receiveOnly = true;
   return path;
}
