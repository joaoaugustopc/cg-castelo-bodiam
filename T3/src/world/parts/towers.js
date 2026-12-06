import * as THREE from 'three';

function cylindrical(mesh) {
   mesh.userData.uvProjection = 'cylinder';
   return mesh;
}
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { createRectCrown } from './walls.js';
import { createSpiralStairs } from './stairs.js';
import { addBox, annularSectorGeometry, ringSectorGeometry } from './primitives.js';
import { archCutters, carve, operand, withMaterialIndex } from './csg.js';
import { arrowSlitCutters } from './openings.js';

function wrapAngle(a) {
   const full = Math.PI * 2;
   return ((a % full) + full) % full;
}

function oppositeOf(azimuths) {
   let x = 0;
   let z = 0;
   for (const a of azimuths) {
      x += Math.cos(a);
      z += Math.sin(a);
   }
   return Math.atan2(-z, -x);
}

export function createCornerTower({ doorAzimuths = [] } = {}) {
   const group = new THREE.Group();
   const castleCfg = CONFIG.world.castle;
   const {
      cornerTowerRadius: radius,
      cornerTowerHeight: height,
      cornerTowerSegments: segments,
      cornerTowerCrownHeight: crownHeight,
      cornerTowerPlinthHeight: plinthHeight,
      cornerTowerPlinthExtra: plinthExtra,
      cornerTowerPlinthTopRatio: plinthTopRatio,
      cornerTowerCorniceRatio: corniceRatio,
      walkwayHeight: floorY,
      merlonWidth,
      merlonGap,
      merlonThickness,
      seam,
   } = castleCfg;
   const { wallThickness: ringThickness, roofDrop, roofThickness, hatchMargin } = castleCfg.towerAccess;
   const { newelRadius } = castleCfg.towerAccess.spiral;
   const innerRadius = radius - ringThickness;
   const roofTop = height - roofDrop;

   const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + plinthExtra * plinthTopRatio, radius + plinthExtra, plinthHeight, segments),
      MATERIALS.stoneDark
   );
   plinth.position.y = plinthHeight / 2;
   group.add(cylindrical(plinth));

   const core = new THREE.Mesh(new THREE.CylinderGeometry(innerRadius + seam, innerRadius + seam, floorY, segments), MATERIALS.stone);
   core.position.y = floorY / 2;
   group.add(cylindrical(core));
   const openings = [
      ...doorAzimuths.map((azimuth) => ({ azimuth, passable: true, cutters: towerDoorCutters({ azimuth, radius, innerRadius, floorY }) })),
      ...towerSlits({ doorAzimuths, radius, innerRadius }),
   ];
   for (const piece of createTowerRing({ openings, radius, innerRadius, height, segments })) group.add(piece);

   const corniceHeight = crownHeight * corniceRatio;
   const corniceRadius = radius + seam * 4;
   const cornice = operand(new THREE.CylinderGeometry(corniceRadius, corniceRadius, corniceHeight, segments), [0, height - corniceHeight / 2, 0]);
   const corniceHole = operand(new THREE.CylinderGeometry(radius - seam * 2, radius - seam * 2, corniceHeight + 1, segments), [0, height - corniceHeight / 2, 0]);
   group.add(cylindrical(carve(cornice, [corniceHole], MATERIALS.stoneLight, { collision: [] })));

   const pitch = merlonWidth + merlonGap;
   const count = Math.max(6, Math.round((2 * Math.PI * radius) / pitch));
   const crownGeometry = new THREE.BoxGeometry(merlonWidth, crownHeight, merlonThickness);
   for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const merlon = new THREE.Mesh(crownGeometry, MATERIALS.stoneLight);
      merlon.rotation.y = angle;
      merlon.position.set(Math.sin(angle) * radius, height + crownHeight / 2 - seam, Math.cos(angle) * radius);
      group.add(merlon);
   }

   const { stepAngle, stepsBeforeOpposite } = castleCfg.towerAccess.spiral;
   const startAngle = oppositeOf(doorAzimuths) - stepsBeforeOpposite * stepAngle;
   const { group: spiral, layout } = createSpiralStairs({
      innerRadius: newelRadius - seam,
      outerRadius: innerRadius + seam,
      totalHeight: roofTop - floorY,
      startAngle,
   });
   spiral.position.y = floorY;
   group.add(spiral);
   assertDoorsClear({ doorAzimuths, layout, innerRadius });

   const { railHeight, railThickness } = CONFIG.world.buildings.stairs;
   const newelHeight = roofTop - floorY + railHeight;
   const newel = new THREE.Mesh(new THREE.CylinderGeometry(newelRadius, newelRadius, newelHeight, 12), MATERIALS.stoneLight);
   newel.position.y = floorY + newelHeight / 2;
   group.add(cylindrical(newel));

   const { height: playerHeight } = CONFIG.player;
   const { headClearance } = CONFIG.world.buildings.block;
   const slabUnderside = roofTop - roofThickness - floorY;
   const firstUnder = layout.findIndex((step) => step.top + playerHeight + headClearance > slabUnderside);
   const hatchStart = layout[firstUnder].startAngle - hatchMargin;
   const hatchEnd = layout[layout.length - 1].endAngle;
   const roof = operand(new THREE.CylinderGeometry(innerRadius + seam, innerRadius + seam, roofThickness, segments), [0, roofTop - roofThickness / 2, 0]);
   const hatch = operand(annularSectorGeometry({
      innerRadius: newelRadius,
      outerRadius: innerRadius + 0.5,
      startAngle: hatchStart,
      endAngle: hatchEnd,
      height: roofThickness + 0.4,
      segments: 12,
   }), [0, roofTop - roofThickness - 0.2, 0]);
   const roofCollision = operand(annularSectorGeometry({
      innerRadius: newelRadius,
      outerRadius: innerRadius + seam,
      startAngle: hatchEnd,
      endAngle: hatchStart + Math.PI * 2,
      height: roofThickness,
      segments: 16,
   }), [0, roofTop - roofThickness, 0]);
   group.add(carve(roof, [hatch], [MATERIALS.floor, MATERIALS.stoneDark], { collision: [roofCollision] }));

   const railLength = innerRadius - newelRadius;
   const railRadius = (innerRadius + newelRadius) / 2;
   const rail = addBox(group, MATERIALS.wood, [railLength, railHeight, railThickness],
      [Math.cos(hatchStart) * railRadius, roofTop + railHeight / 2, Math.sin(hatchStart) * railRadius]);
   rail.rotation.y = -hatchStart;

   return group;
}

function createTowerRing({ openings, radius, innerRadius, height, segments }) {
   const { doorSectorSteps } = CONFIG.world.castle.towerAccess;
   const facet = (Math.PI * 2) / segments;
   const halfSpan = facet * doorSectorSteps;
   const sector = (startAngle, endAngle) => {
      const steps = Math.max(1, Math.round((endAngle - startAngle) / facet));
      const mesh = operand(ringSectorGeometry({ innerRadius, outerRadius: radius, startAngle, endAngle, height, segments: steps }));
      mesh.material = MATERIALS.stone;
      return cylindrical(mesh);
   };
   if (openings.length === 0) return [sector(0, Math.PI * 2)];

   const sorted = openings.map((o) => ({ ...o, azimuth: wrapAngle(o.azimuth) })).sort((a, b) => a.azimuth - b.azimuth);
   const pieces = [];
   for (const { azimuth, cutters, passable = false } of sorted) {
      const last = pieces[pieces.length - 1];
      if (last && azimuth - halfSpan < last.end + 1e-6) {
         last.end = azimuth + halfSpan;
         last.cutters.push(...cutters);
         last.passable ||= passable;
      } else {
         pieces.push({ start: azimuth - halfSpan, end: azimuth + halfSpan, cutters: [...cutters], passable });
      }
   }

   const carved = [MATERIALS.stone, MATERIALS.stoneDark, MATERIALS.slit];
   const meshes = [];
   for (let i = 0; i < pieces.length; i++) {
      const { start, end, cutters, passable } = pieces[i];
      meshes.push(cylindrical(carve(sector(start, end), cutters, carved, { simpleCollision: !passable })));
      const next = i + 1 < pieces.length ? pieces[i + 1].start : pieces[0].start + Math.PI * 2;
      if (next > end + 1e-6) meshes.push(sector(end, next));
   }
   return meshes;
}

function towerDoorCutters({ azimuth, radius, innerRadius, floorY }) {
   const { doorWidth, doorHeight, sillDrop } = CONFIG.world.castle.towerAccess;
   const middle = (radius + innerRadius) / 2;
   return withMaterialIndex(archCutters({
      width: doorWidth,
      height: doorHeight + sillDrop,
      depth: radius - innerRadius + 0.8,
      base: [Math.cos(azimuth) * middle, floorY - sillDrop, Math.sin(azimuth) * middle],
      yaw: Math.PI / 2 - azimuth,
   }), 1);
}

function towerSlits({ doorAzimuths, radius, innerRadius }) {
   const { cornerTower: layout } = CONFIG.world.castle.arrowSlit;
   const outward = oppositeOf(doorAzimuths);
   return layout.offsets.map((offset) => {
      const azimuth = outward + offset;
      const yaw = Math.PI / 2 - azimuth;
      const face = (y) => [Math.cos(azimuth) * radius, y, Math.sin(azimuth) * radius];
      return {
         azimuth,
         cutters: [
            ...withMaterialIndex(arrowSlitCutters({ base: face(layout.lowSillY), yaw }), 2),
            ...withMaterialIndex(arrowSlitCutters({ base: face(layout.highSillY), yaw, depth: radius - innerRadius + 0.3 }), 1),
         ],
      };
   });
}

function assertDoorsClear({ doorAzimuths, layout, innerRadius }) {
   const { doorWidth, doorHeight } = CONFIG.world.castle.towerAccess;
   const halfAngle = Math.asin(doorWidth / 2 / innerRadius);
   for (const door of doorAzimuths) {
      for (const offset of [-halfAngle, 0, halfAngle]) {
         const a = wrapAngle(door + offset);
         for (const step of layout) {
            const from = wrapAngle(step.startAngle);
            const span = step.endAngle - step.startAngle;
            if (wrapAngle(a - from) > span) continue;
            console.assert(step.bottom > doorHeight, 'Degrau do caracol passa baixo sobre a porta da torre (F20).');
            break;
         }
      }
   }
}

export function createMidTower() {
   const group = new THREE.Group();
   const { midTowerWidth: width, midTowerDepth: depth, midTowerHeight: height, seam } = CONFIG.world.castle;
   const { midTower: slits } = CONFIG.world.castle.arrowSlit;
   const slab = slits.frontDepth;
   const coreDepth = depth - 2 * slab;
   const carved = [MATERIALS.stone, MATERIALS.slit];

   const piece = (pieceDepth, z) => operand(new THREE.BoxGeometry(width, height, pieceDepth), [0, height / 2, z]);
   const slitsOn = (sillYs, faceZ, yaw) => sillYs.flatMap((y) => arrowSlitCutters({ base: [0, y, faceZ], yaw }));

   group.add(carve(piece(slab, depth / 2 - slab / 2), slitsOn(slits.outerSillYs, depth / 2, 0), carved, { simpleCollision: true }));
   group.add(carve(piece(coreDepth, 0), walkwayTunnelCutters({ length: width }), [MATERIALS.stone, MATERIALS.stoneDark]));
   group.add(carve(piece(slab, -depth / 2 + slab / 2), slitsOn(slits.innerSillYs, -depth / 2, Math.PI), carved, { simpleCollision: true }));

   const crown = createRectCrown({ width, depth });
   crown.position.y = height - seam;
   group.add(crown);

   return group;
}

export function walkwayTunnelCutters({ length }) {
   const { wallThickness, parapetThickness, walkwayHeight, walkwayTunnelRectHeight } = CONFIG.world.castle;
   const { sillDrop } = CONFIG.world.castle.towerAccess;
   const width = wallThickness - 2 * parapetThickness;
   return archCutters({
      width,
      height: walkwayTunnelRectHeight + width / 2 + sillDrop,
      depth: length + 1,
      base: [0, walkwayHeight - sillDrop, 0],
      yaw: Math.PI / 2,
   });
}
