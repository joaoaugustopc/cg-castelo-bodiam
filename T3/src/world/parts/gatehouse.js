import * as THREE from 'three';
import { MATERIALS } from '../materials.js';
import { CONFIG } from '../../core/config.js';
import { createRectCrown } from './walls.js';
import { walkwayTunnelCutters } from './towers.js';
import { carve, operand, withMaterialIndex } from './csg.js';
import { arrowSlitCutters, pointedArchCutters } from './openings.js';

export function createGatehouse() {
   const group = new THREE.Group();
   const {
      towerWidth,
      towerDepth,
      towerHeight,
      passageWidth,
      passageHeight,
      machicolationDepth,
      machicolationHeight,
      portico,
      portcullis,
   } = CONFIG.world.castle.gatehouse;
   const { seam } = CONFIG.world.castle;
   const { gatehouse: slitLayout } = CONFIG.world.castle.arrowSlit;

   const front = portico.frontSlab;
   const coreDepth = towerDepth - 2 * front;
   const frontZ = towerDepth / 2 - front / 2;
   const faceZ = towerDepth / 2;
   const tunnel = walkwayTunnelCutters({ length: passageWidth + towerWidth * 2 });

   const porticoWidth = passageWidth + 2 * portico.reveal;
   const porticoCutters = withMaterialIndex(pointedArchCutters({
      width: porticoWidth,
      springHeight: portico.springHeight,
      radius: porticoWidth * portico.radiusRatio,
      depth: portico.depth,
      faceZ,
      bottom: -seam,
   }), 1);
   const grooveZ = faceZ - portico.depth - portcullis.grooveDepth;
   const grooves = withMaterialIndex([-1, 1].map((side) => operand(
      new THREE.BoxGeometry(portcullis.grooveWidth * 2, passageHeight + seam * 2, portcullis.grooveDepth),
      [side * passageWidth / 2, passageHeight / 2, grooveZ],
   )), 2);
   const slot = withMaterialIndex([operand(
      new THREE.BoxGeometry(passageWidth + portcullis.grooveWidth * 2, portcullis.slotHeight + seam, portcullis.grooveDepth),
      [0, passageHeight + portcullis.slotHeight / 2 - seam, grooveZ],
   )], 2);

   const carvedSlices = ({ width, height, centerX, centerY, frontCutters }) => {
      const slice = (sliceDepth, z) => operand(new THREE.BoxGeometry(width, height, sliceDepth), [centerX, centerY, z]);
      const materials = [MATERIALS.stone, MATERIALS.stoneDark, MATERIALS.slit];
      group.add(carve(slice(front, frontZ), frontCutters, materials));
      group.add(carve(slice(coreDepth, 0), tunnel, materials));
      const back = slice(front, -frontZ);
      back.material = MATERIALS.stone;
      group.add(back);
   };

   const towerOffsetX = passageWidth / 2 + towerWidth / 2;
   for (const side of [-1, 1]) {
      const x = side * towerOffsetX;
      const slits = withMaterialIndex(slitLayout.sillYs.flatMap((y) => arrowSlitCutters({ base: [x, y, faceZ] })), 2);
      carvedSlices({ width: towerWidth, height: towerHeight, centerX: x, centerY: towerHeight / 2, frontCutters: [...porticoCutters, ...grooves, ...slits] });
   }

   carvedSlices({
      width: passageWidth + seam * 2,
      height: towerHeight - passageHeight,
      centerX: 0,
      centerY: passageHeight + (towerHeight - passageHeight) / 2,
      frontCutters: [...porticoCutters, ...slot],
   });

   group.add(createPortcullis({ z: grooveZ }));

   const machicolation = new THREE.Mesh(
      new THREE.BoxGeometry(passageWidth + towerWidth * 2, machicolationHeight, towerDepth + machicolationDepth),
      MATERIALS.stoneDark
   );
   machicolation.position.set(0, towerHeight - machicolationHeight / 2, machicolationDepth / 2);
   group.add(machicolation);

   const crown = createRectCrown({ width: passageWidth + towerWidth * 2, depth: towerDepth + machicolationDepth });
   crown.position.y = towerHeight - seam;
   group.add(crown);

   const doorAnchor = new THREE.Object3D();
   group.add(doorAnchor);

   return { group, doorAnchor };
}

function createPortcullis({ z }) {
   const group = new THREE.Group();
   const { passageWidth, passageHeight, portcullis } = CONFIG.world.castle.gatehouse;
   const { bar, spacing, rows, visible, slotHeight, grooveWidth } = portcullis;
   const width = passageWidth + grooveWidth;
   const bottom = passageHeight - visible;
   const top = passageHeight + slotHeight - bar;
   const count = Math.floor(width / spacing) + 1;
   const first = -((count - 1) * spacing) / 2;

   const barGeometry = new THREE.BoxGeometry(bar, top - bottom, bar);
   const tipGeometry = new THREE.ConeGeometry(bar * 0.7, bar * 3, 4);
   tipGeometry.rotateX(Math.PI);
   for (let i = 0; i < count; i++) {
      const x = first + i * spacing;
      const vertical = new THREE.Mesh(barGeometry, MATERIALS.iron);
      vertical.position.set(x, (bottom + top) / 2, z);
      group.add(vertical);
      const tip = new THREE.Mesh(tipGeometry, MATERIALS.iron);
      tip.position.set(x, bottom - bar * 1.5, z);
      group.add(tip);
   }
   const crossGeometry = new THREE.BoxGeometry(width, bar, bar);
   for (let i = 0; i < rows; i++) {
      const cross = new THREE.Mesh(crossGeometry, MATERIALS.iron);
      cross.position.set(0, bottom + bar + i * spacing, z);
      group.add(cross);
   }
   return group;
}
