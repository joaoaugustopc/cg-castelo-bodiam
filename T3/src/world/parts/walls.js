import * as THREE from 'three';
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { addBox } from './primitives.js';
import { carve, operand } from './csg.js';
import { arrowSlitCutters } from './openings.js';

function splitByGap(length, gap) {
   const half = length / 2;
   if (!gap) return [{ start: -half, end: half }];
   const segments = [];
   if (gap.start > -half) segments.push({ start: -half, end: Math.min(gap.start, half) });
   if (gap.end < half) segments.push({ start: Math.max(gap.end, -half), end: half });
   return segments;
}

export function createCurtainWall({ length, gap = null, innerGap = null } = {}) {
   const group = new THREE.Group();
   const { wallHeight, wallThickness, walkwayHeight, parapetHeight, parapetThickness, seam } = CONFIG.world.castle;

   group.add(createWallBody({ length }));

   const outerHeight = wallHeight - walkwayHeight;
   const outerZ = wallThickness / 2 - parapetThickness / 2 + seam;
   const innerZ = -wallThickness / 2 + parapetThickness / 2 - seam;

   for (const seg of splitByGap(length, gap)) {
      const segLength = seg.end - seg.start;
      const segCenter = (seg.start + seg.end) / 2;

      addBox(group, MATERIALS.stoneDark, [segLength, outerHeight, parapetThickness], [segCenter, walkwayHeight + outerHeight / 2 - seam, outerZ]);
   }

   for (const seg of splitByGap(length, innerGap)) {
      const segLength = seg.end - seg.start;
      addBox(group, MATERIALS.stoneDark, [segLength, parapetHeight, parapetThickness], [(seg.start + seg.end) / 2, walkwayHeight + parapetHeight / 2 - seam, innerZ]);
   }

   const merlons = createMerlons({ length, gap });
   merlons.position.set(0, wallHeight - seam, outerZ);
   group.add(merlons);

   return group;
}

function createWallBody({ length }) {
   const group = new THREE.Group();
   const { walkwayHeight, wallThickness } = CONFIG.world.castle;
   const { panelWidth, wall } = CONFIG.world.castle.arrowSlit;
   const half = length / 2;

   const usable = length - 2 * wall.endClearance - panelWidth;
   const count = usable < 0 ? 0 : Math.floor(usable / wall.spacing) + 1;
   const first = -((count - 1) * wall.spacing) / 2;

   let cursor = -half;
   const plain = (to) => {
      if (to - cursor > 1e-6) addBox(group, MATERIALS.stone, [to - cursor, walkwayHeight, wallThickness], [(cursor + to) / 2, walkwayHeight / 2, 0]);
   };
   for (let i = 0; i < count; i++) {
      const x = first + i * wall.spacing;
      plain(x - panelWidth / 2);
      const panel = operand(new THREE.BoxGeometry(panelWidth, walkwayHeight, wallThickness), [x, walkwayHeight / 2, 0]);
      const cutters = arrowSlitCutters({ base: [x, wall.sillY, wallThickness / 2] });
      group.add(carve(panel, cutters, [MATERIALS.stone, MATERIALS.slit], { simpleCollision: true }));
      cursor = x + panelWidth / 2;
   }
   plain(half);
   return group;
}

function createMerlons({ length, gap = null } = {}) {
   const group = new THREE.Group();
   const { merlonWidth, merlonGap, merlonHeight, merlonThickness } = CONFIG.world.castle;

   const pitch = merlonWidth + merlonGap;
   const count = Math.max(1, Math.round(length / pitch));
   const used = count * pitch - merlonGap;
   const start = -used / 2 + merlonWidth / 2;

   const geometry = new THREE.BoxGeometry(merlonWidth, merlonHeight, merlonThickness);

   for (let i = 0; i < count; i++) {
      const x = start + i * pitch;
      if (gap && x + merlonWidth / 2 > gap.start && x - merlonWidth / 2 < gap.end) continue;

      const merlon = new THREE.Mesh(geometry, MATERIALS.stoneLight);
      merlon.position.set(x, merlonHeight / 2, 0);
      group.add(merlon);
   }

   return group;
}

function createFittedMerlons({ length, thickness }) {
   const group = new THREE.Group();
   const { merlonWidth, merlonGap, merlonHeight } = CONFIG.world.castle;

   const count = Math.max(2, Math.round((length + merlonGap) / (merlonWidth + merlonGap)));
   const pitch = (length - merlonWidth) / (count - 1);
   const geometry = new THREE.BoxGeometry(merlonWidth, merlonHeight, thickness);
   for (let i = 0; i < count; i++) {
      const merlon = new THREE.Mesh(geometry, MATERIALS.stoneLight);
      merlon.position.set(-length / 2 + merlonWidth / 2 + i * pitch, merlonHeight / 2, 0);
      group.add(merlon);
   }
   return group;
}

export function createRectCrown({ width, depth, thickness = CONFIG.world.castle.merlonThickness }) {
   const group = new THREE.Group();
   const { merlonGap } = CONFIG.world.castle;

   for (const side of [1, -1]) {
      const row = createFittedMerlons({ length: width, thickness });
      row.position.z = side * (depth / 2 - thickness / 2);
      group.add(row);
   }

   const sideLength = depth - 2 * (thickness + merlonGap);
   for (const side of [-1, 1]) {
      const lateral = createFittedMerlons({ length: sideLength, thickness });
      lateral.rotation.y = (side * Math.PI) / 2;
      lateral.position.x = side * (width / 2 - thickness / 2);
      group.add(lateral);
   }

   return group;
}
