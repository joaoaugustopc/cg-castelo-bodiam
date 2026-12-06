import * as THREE from 'three';
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { createRectCrown } from './walls.js';
import { createStraightStairs, getStairsLayout } from './stairs.js';
import { addBox } from './primitives.js';

function addBoxBetween(group, material, [x0, x1], [y0, y1], [z0, z1]) {
   return addBox(group, material, [x1 - x0, y1 - y0, z1 - z0], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
}

function plastered(inner) {
   const materials = Array(6).fill(MATERIALS.stone);
   materials[inner] = MATERIALS.plaster;
   return materials;
}

function createPerimeterWalls({ width, depth, wallHeight }) {
   const group = new THREE.Group();
   const { wallThickness, doorWidth, doorHeight } = CONFIG.world.buildings;
   const halfW = width / 2;
   const halfD = depth / 2;

   addBox(group, plastered(4), [width, wallHeight, wallThickness], [0, wallHeight / 2, -halfD + wallThickness / 2]);

   for (const side of [-1, 1]) {
      addBox(group, plastered(side > 0 ? 1 : 0), [wallThickness, wallHeight, depth], [side * (halfW - wallThickness / 2), wallHeight / 2, 0]);
   }

   const { pathLift } = CONFIG.world.exterior;
   const plank = CONFIG.textures.floorThickness;
   addBox(group, MATERIALS.woodFloor, [width - 2 * wallThickness, plank, depth - 2 * wallThickness], [0, pathLift + plank / 2, 0]).userData.receiveOnly = true;

   const frontSegWidth = (width - doorWidth) / 2;
   for (const side of [-1, 1]) {
      addBox(group, plastered(5), [frontSegWidth, wallHeight, wallThickness], [side * (doorWidth / 2 + frontSegWidth / 2), wallHeight / 2, halfD - wallThickness / 2]);
   }

   const lintelHeight = wallHeight - doorHeight;
   if (lintelHeight > 0) {
      addBox(group, plastered(5), [doorWidth, lintelHeight, wallThickness], [0, doorHeight + lintelHeight / 2, halfD - wallThickness / 2]);
   }

   return group;
}

function createWindows({ width, depth }) {
   const group = new THREE.Group();
   const { windowsPerSide, doorWindowGap, windowEndMargin, windowWidth, windowHeight, windowY } =
      CONFIG.world.buildings.block;
   const { wallThickness, doorWidth } = CONFIG.world.buildings;
   const { seam } = CONFIG.world.castle;

   const geometry = new THREE.BoxGeometry(windowWidth, windowHeight, seam * 2);
   const faceZs = [
      depth / 2,
      depth / 2 - wallThickness,
      -depth / 2,
      -depth / 2 + wallThickness,
   ];
   const nearX = doorWidth / 2 + doorWindowGap + windowWidth / 2;
   const farX = width / 2 - windowEndMargin - windowWidth / 2;
   const xs = [];
   for (let i = 0; i < windowsPerSide; i++) {
      const x = windowsPerSide === 1 ? nearX : nearX + ((farX - nearX) * i) / (windowsPerSide - 1);
      xs.push(-x, x);
   }

   for (const z of faceZs) {
      for (const x of xs) {
         const pane = new THREE.Mesh(geometry, MATERIALS.slit);
         pane.position.set(x, windowY, z);
         group.add(pane);
      }
   }
   return group;
}

function createRectParapet({ width, depth, height, thickness }) {
   const group = new THREE.Group();

   for (const side of [1, -1]) {
      addBox(group, MATERIALS.stoneDark, [width, height, thickness], [0, height / 2, side * (depth / 2 - thickness / 2)]);
   }
   for (const side of [-1, 1]) {
      addBox(group, MATERIALS.stoneDark, [thickness, height, depth], [side * (width / 2 - thickness / 2), height / 2, 0]);
   }

   return group;
}

function createStairsWithOpening({ side, width, depth, wallHeight }) {
   const { wallThickness, floorThickness, stairs: stairsCfg } = CONFIG.world.buildings;
   const { headClearance, openingMargin, stairEntryClearance, stairs: blockStairs } = CONFIG.world.buildings.block;
   const { seam } = CONFIG.world.castle;
   const { radius, height: playerHeight } = CONFIG.player;

   const { steps, rise, run } = getStairsLayout({
      totalHeight: wallHeight,
      stepHeight: blockStairs.stepHeight,
      stepDepth: blockStairs.stepDepth,
   });

   const slabUnderside = wallHeight - floorThickness;
   let firstBlocked = steps;
   for (let i = 0; i < steps; i++) {
      if (rise * (i + 1) + playerHeight + headClearance > slabUnderside) {
         firstBlocked = i;
         break;
      }
   }

   const innerHalfW = width / 2 - wallThickness;
   const backInnerZ = -depth / 2 + wallThickness;
   const startX = -side * (innerHalfW - stairEntryClearance);
   const endX = startX + side * run;
   const openStartX = startX + side * (firstBlocked * blockStairs.stepDepth - 2 * radius - openingMargin);

   const stairs = createStraightStairs({
      width: stairsCfg.width,
      totalHeight: wallHeight,
      run,
      stepHeight: blockStairs.stepHeight,
      railSides: [-side],
   });
   stairs.rotation.y = side * (Math.PI / 2);
   stairs.position.set(startX, 0, backInnerZ - seam + stairsCfg.width / 2);

   const roomEdgeZ = backInnerZ - seam + stairsCfg.width;
   const opening = {
      x: [Math.min(openStartX, endX), Math.max(openStartX, endX)],
      z: [backInnerZ, roomEdgeZ + openingMargin],
      lowEdgeX: openStartX,
   };

   return { stairs, opening };
}

function createTerrace({ side, width, depth, wallHeight, opening }) {
   const group = new THREE.Group();
   const { floorThickness, wallThickness } = CONFIG.world.buildings;
   const { terraceParapetHeight } = CONFIG.world.buildings.block;

   const halfW = width / 2 - wallThickness / 2;
   const halfD = depth / 2 - wallThickness / 2;
   const slabY = [wallHeight - floorThickness, wallHeight];
   const [openX0, openX1] = opening.x;
   const [openZ0, openZ1] = opening.z;

   const slabPieces = [
      [[-halfW, openX0], [-halfD, halfD]],
      [[openX1, halfW], [-halfD, halfD]],
      [[openX0, openX1], [openZ1, halfD]],
      [[openX0, openX1], [-halfD, openZ0]],
   ];
   for (const [xRange, zRange] of slabPieces) {
      if (xRange[1] - xRange[0] <= 0 || zRange[1] - zRange[0] <= 0) continue;
      addBoxBetween(group, MATERIALS.floor, xRange, slabY, zRange);
   }

   const parapet = createRectParapet({ width, depth, height: terraceParapetHeight, thickness: wallThickness });
   parapet.position.y = wallHeight;
   group.add(parapet);

   const crown = createRectCrown({ width, depth, thickness: wallThickness });
   crown.position.y = wallHeight + terraceParapetHeight;
   group.add(crown);

   const railY = [wallHeight, wallHeight + terraceParapetHeight];
   addBoxBetween(group, MATERIALS.stoneDark, [openX0, openX1], railY, [openZ1, openZ1 + wallThickness]);
   const lowEdgeXs = side === 1 ? [openX0 - wallThickness, openX0] : [openX1, openX1 + wallThickness];
   addBoxBetween(group, MATERIALS.stoneDark, lowEdgeXs, railY, [openZ0, openZ1 + wallThickness]);

   return group;
}

export function createTerraceBlock({ side = 1 } = {}) {
   const group = new THREE.Group();
   const { width, depth, wallHeight } = CONFIG.world.buildings.block;

   group.add(createPerimeterWalls({ width, depth, wallHeight }));
   group.add(createWindows({ width, depth }));

   const { stairs, opening } = createStairsWithOpening({ side, width, depth, wallHeight });
   group.add(stairs);
   group.add(createTerrace({ side, width, depth, wallHeight, opening }));

   const doorAnchor = new THREE.Object3D();
   doorAnchor.position.set(0, 0, depth / 2 - CONFIG.world.buildings.wallThickness / 2);
   group.add(doorAnchor);

   return { group, doorAnchor };
}
