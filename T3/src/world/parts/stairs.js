import * as THREE from "three";
import { MATERIALS } from "../materials.js";
import { CONFIG } from "../../core/config.js";
import { addBox, annularSectorGeometry } from "./primitives.js";

function stepCount(totalHeight, stepHeight) {
   return Math.max(1, Math.ceil(totalHeight / stepHeight));
}

export function getStairsLayout({ totalHeight, stepHeight, stepDepth }) {
   const steps = stepCount(totalHeight, stepHeight);
   return { steps, rise: totalHeight / steps, run: steps * stepDepth };
}

export function createStraightStairs({
   width,
   totalHeight,
   run,
   stepHeight = 0.3,
   railSides = [-1, 1],
   material = MATERIALS.floor,
} = {}) {
   const group = new THREE.Group();
   console.assert(
      stepHeight < CONFIG.player.stepHeight,
      "Degrau maior que stepHeight: o jogador vai travar ao subir (F09).",
   );

   const steps = stepCount(totalHeight, stepHeight);
   const realStepHeight = totalHeight / steps;
   const stepDepth = run / steps;

   for (let i = 0; i < steps; i++) {
      const riseTop = realStepHeight * (i + 1);
      addBox(group, material, [width, riseTop, stepDepth], [0, riseTop / 2, stepDepth * i + stepDepth / 2]);
   }

   const { railHeight, railThickness } = CONFIG.world.buildings.stairs;
   const angle = Math.atan2(totalHeight, run);
   const railLength = Math.hypot(totalHeight, run);
   const railGeometry = new THREE.BoxGeometry(
      railThickness,
      railHeight,
      railLength,
   );
   for (const side of railSides) {
      const rail = new THREE.Mesh(railGeometry, MATERIALS.wood);
      rail.rotation.x = -angle;
      rail.position.set(
         side * (width / 2 + railThickness / 2),
         totalHeight / 2 + railHeight / 2,
         run / 2,
      );
      group.add(rail);
   }

   return group;
}

export function getWallAccessRun() {
   const { walkwayHeight } = CONFIG.world.castle;
   const { sinkDepth, stepDepth } = CONFIG.world.buildings.wallAccess;
   const { stepHeight } = CONFIG.world.buildings.stairs;
   return stepCount(walkwayHeight + sinkDepth, stepHeight) * stepDepth;
}

export function createWallAccessStairs({ railSides = [-1, 1] } = {}) {
   const group = new THREE.Group();
   const { walkwayHeight } = CONFIG.world.castle;
   const { width, sinkDepth, landingLength } =
      CONFIG.world.buildings.wallAccess;
   const { stepHeight, railHeight, railThickness } =
      CONFIG.world.buildings.stairs;

   const topY = walkwayHeight;
   const totalHeight = topY + sinkDepth;
   const run = getWallAccessRun();

   const stairs = createStraightStairs({
      width,
      totalHeight,
      run,
      stepHeight,
      railSides,
      material: MATERIALS.stone,
   });
   stairs.position.y = -sinkDepth;
   group.add(stairs);

   addBox(group, MATERIALS.stone, [width, totalHeight, landingLength], [0, topY - totalHeight / 2, run + landingLength / 2]);

   for (const side of railSides) {
      addBox(group, MATERIALS.wood, [railThickness, railHeight, landingLength], [side * (width / 2 + railThickness / 2), topY + railHeight / 2, run + landingLength / 2]);
   }
   addBox(group, MATERIALS.wood, [width + 2 * railThickness, railHeight, railThickness], [0, topY + railHeight / 2, run + landingLength]);

   return group;
}

export function createSpiralStairs({ innerRadius, outerRadius, totalHeight, startAngle, material = MATERIALS.floor }) {
   const group = new THREE.Group();
   const { maxRise, stepAngle, slabExtra, segments } = CONFIG.world.castle.towerAccess.spiral;

   const steps = stepCount(totalHeight, maxRise);
   const rise = totalHeight / steps;
   console.assert(rise < CONFIG.player.stepHeight, "Degrau do caracol maior que stepHeight: o jogador vai travar (F09).");
   const thickness = rise + slabExtra;

   const layout = [];
   for (let i = 0; i < steps; i++) {
      const a0 = startAngle + i * stepAngle;
      const a1 = a0 + stepAngle;
      const top = rise * (i + 1);
      const geometry = annularSectorGeometry({ innerRadius, outerRadius, startAngle: a0, endAngle: a1, height: thickness, segments });
      const step = new THREE.Mesh(geometry, material);
      step.position.y = top - thickness;
      step.userData.collisionGeometries = [annularSectorGeometry({ innerRadius, outerRadius, startAngle: a0, endAngle: a1, height: thickness, segments: 1 })];
      group.add(step);
      layout.push({ startAngle: a0, endAngle: a1, top, bottom: top - thickness });
   }

   return { group, layout };
}
