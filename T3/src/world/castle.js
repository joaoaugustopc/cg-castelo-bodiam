import * as THREE from "three";
import { CONFIG } from "../core/config.js";
import { texture } from "../core/assets.js";
import { createCurtainWall } from "./parts/walls.js";
import { createCornerTower, createMidTower } from "./parts/towers.js";
import { createGatehouse } from "./parts/gatehouse.js";
import { createTerraceBlock } from "./parts/buildings.js";
import { createGroundCollider, createGroundSkirt, createOuterPath, createTrunkColliders, planTrees } from './parts/outskirts.js';
import { createDirtFloor, createDirtPath } from "./parts/path.js";
import { createWallAccessStairs, getWallAccessRun } from "./parts/stairs.js";
import { Door, createSwingLeaf } from "./doors.js";
import { createPortalSite } from "./parts/portal.js";
import {
   createArchBridge,
   createBanks,
   createBoundaryFence,
   createCauseway,
   createCourtyardLawn,
   createFoundation,
   createOctagonIsland,
   createSandPath,
   createWater,
   octagonApothem,
} from "./parts/exterior.js";

export function buildCastle({ scene, collisionWorld }) {
   const group = new THREE.Group();
   const doors = [];

   const place = (object, x, z, rotationY = 0) => {
      object.rotation.y = rotationY;
      object.position.set(x, 0, z);
      group.add(object);
      collisionWorld.addStatic(object);
      return object;
   };

   const castleCfg = CONFIG.world.castle;
   const { width, depth, wallGapWidth, midTowerWidth } = castleCfg;
   const { towerWidth: gateTowerWidth, towerDepth, passageWidth, passageHeight } = castleCfg.gatehouse;

   const halfWidth = width / 2;
   const halfDepth = depth / 2;
   const gatehouseHalfSpan = passageWidth / 2 + gateTowerWidth;
   const midHalfSpan = midTowerWidth / 2;
   const breachGap = { start: -wallGapWidth / 2, end: wallGapWidth / 2 };

   const exteriorCfg = CONFIG.world.exterior;
   const { waterLevel, foundationMargin: margin, foundationSink } = exteriorCfg;
   const water = createWater({ size: CONFIG.world.outskirts.cellSize, normals: texture('waterNormals') });
   water.position.y = waterLevel;
   group.add(water);

   const { wallThickness, cornerTowerRadius, cornerTowerPlinthExtra, midTowerDepth: midDepth } = castleCfg;
   const foundation = createFoundation({
      bottom: waterLevel - foundationSink,
      rects: [
         { x: 0, z: 0, width: width + wallThickness + 2 * margin, depth: depth + wallThickness + 2 * margin },
         { x: 0, z: -halfDepth, width: midTowerWidth + 2 * margin, depth: midDepth + 2 * margin },
         { x: halfWidth, z: 0, width: midDepth + 2 * margin, depth: midTowerWidth + 2 * margin },
         { x: -halfWidth, z: 0, width: midDepth + 2 * margin, depth: midTowerWidth + 2 * margin },
         { x: 0, z: halfDepth, width: 2 * gatehouseHalfSpan + 2 * margin, depth: towerDepth + 2 * margin },
      ],
      circles: [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({
         x: sx * halfWidth,
         z: sz * halfDepth,
         radius: cornerTowerRadius + cornerTowerPlinthExtra + margin,
      }))),
   });
   group.add(foundation);
   collisionWorld.addStatic(foundation);

   group.add(createCourtyardLawn({ width, depth }));

   const { wallOverlap } = castleCfg.towerAccess;
   const cornerTrim = Math.sqrt(cornerTowerRadius ** 2 - (wallThickness / 2) ** 2) - wallOverlap;
   const span = (from, to) => ({ length: to - from, center: (from + to) / 2 });
   const north = span(gatehouseHalfSpan - castleCfg.seam, halfWidth - cornerTrim);
   const south = span(midHalfSpan - castleCfg.seam, halfWidth - cornerTrim);
   const side = span(midHalfSpan - castleCfg.seam, halfDepth - cornerTrim);
   const breachCenterX = -south.center;
   const { towerClearance, landingLength } = CONFIG.world.buildings.wallAccess;
   const accessStartX = -midHalfSpan - towerClearance;
   const landingEastX = accessStartX - getWallAccessRun();
   const landingGap = {
      start: breachCenterX - landingEastX,
      end: breachCenterX - landingEastX + landingLength,
   };

   const walls = [
      [north.length, -north.center, halfDepth, 0],
      [north.length, north.center, halfDepth, 0],
      [south.length, breachCenterX, -halfDepth, Math.PI, { gap: breachGap, innerGap: landingGap }],
      [south.length, south.center, -halfDepth, Math.PI],
      [side.length, halfWidth, side.center, Math.PI / 2],
      [side.length, halfWidth, -side.center, Math.PI / 2],
      [side.length, -halfWidth, side.center, -Math.PI / 2],
      [side.length, -halfWidth, -side.center, -Math.PI / 2],
   ];
   for (const [length, x, z, rotationY, options] of walls) {
      place(createCurtainWall({ length, ...options }), x, z, rotationY);
   }

   for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
         const doorAzimuths = [Math.atan2(0, -sx), Math.atan2(-sz, 0)];
         place(createCornerTower({ doorAzimuths }), sx * halfWidth, sz * halfDepth);
      }
   }

   place(createMidTower(), 0, -halfDepth, Math.PI);
   place(createMidTower(), halfWidth, 0, Math.PI / 2);
   place(createMidTower(), -halfWidth, 0, -Math.PI / 2);

   const gatehouse = createGatehouse();
   gatehouse.group.position.set(0, 0, halfDepth);
   group.add(gatehouse.group);
   collisionWorld.addStatic(gatehouse.group);

   const buildingsCfg = CONFIG.world.buildings;
   const blockCfg = buildingsCfg.block;
   const pathCfg = buildingsCfg.path;
   const blockCenterX = pathCfg.width / 2 + blockCfg.pathGap + blockCfg.depth / 2;

   const blocks = [1, -1].map((side) => {
      const block = createTerraceBlock({ side });
      const yaw = side * (Math.PI / 2);
      const x = -side * blockCenterX;
      place(block.group, x, blockCfg.centerZ, yaw);
      return { ...block, yaw, x };
   });

   const accessZ = -halfDepth + castleCfg.wallThickness / 2 + buildingsCfg.wallAccess.width / 2 - castleCfg.seam;
   place(createWallAccessStairs({ railSides: [1] }), accessStartX, accessZ, -Math.PI / 2);

   const addDoubleDoor = ({ doorAnchor, yaw, width, height }) => {
      const leafWidth = width / 2;
      for (const hingeSide of [-1, 1]) {
         const { hinge, openRotationY } = createSwingLeaf({ width: leafWidth, height, hingeSide });
         hinge.position.x = hingeSide * leafWidth;
         const leafCenter = new THREE.Object3D();
         leafCenter.position.x = (hingeSide * leafWidth) / 2;
         doorAnchor.add(hinge, leafCenter);
         group.attach(hinge);
         hinge.rotation.set(0, yaw, 0);
         hinge.userData.dynamic = true;
         doors.push(
            new Door({
               object: hinge,
               closed: { rotationY: yaw },
               open: { rotationY: yaw + openRotationY },
               blockWidth: leafWidth,
               blockHeight: height,
               blockAnchor: leafCenter,
            }),
         );
      }
   };

   addDoubleDoor({
      doorAnchor: gatehouse.doorAnchor,
      yaw: 0,
      width: passageWidth,
      height: passageHeight,
   });
   for (const { doorAnchor, yaw } of blocks) {
      addDoubleDoor({
         doorAnchor,
         yaw,
         width: buildingsCfg.doorWidth,
         height: buildingsCfg.doorHeight,
      });
   }

   const { seam, midTowerDepth } = castleCfg;
   const southEnd = -(halfDepth - midTowerDepth / 2) - seam;
   const courtyardEnd = halfDepth - towerDepth / 2 + seam;
   const gateFrontZ = halfDepth + towerDepth / 2;

   const segments = [
      { start: southEnd, end: courtyardEnd, width: pathCfg.width },
      { start: courtyardEnd - 2 * seam, end: gateFrontZ, width: passageWidth },
   ];
   const doorX = blockCenterX - blockCfg.depth / 2;
   const spurStart = pathCfg.width / 2 - seam;
   const spurEnd = doorX + buildingsCfg.wallThickness / 2;
   for (const side of [-1, 1]) {
      const spur = createDirtPath({ length: spurEnd - spurStart, width: pathCfg.doorWidth, ruts: false });
      spur.position.set(side * (spurStart + spurEnd) / 2, 0, blockCfg.centerZ);
      group.add(spur);
   }

   for (const { yaw, x } of blocks) {
      const floor = createDirtFloor({ width: blockCfg.width, depth: blockCfg.depth });
      floor.rotation.y = yaw;
      floor.position.set(x, 0, blockCfg.centerZ);
      group.add(floor);
   }

   for (const { start, end, width: pathWidth } of segments) {
      const segment = createDirtPath({ length: end - start, width: pathWidth });
      segment.rotation.y = Math.PI / 2;
      segment.position.set(0, 0, (start + end) / 2);
      group.add(segment);
   }

   const { bridge: bridgeCfg, octagon: octagonCfg, causeway: causewayCfg, sandPathWidth } = exteriorCfg;
   const placeAccess = (object, z) => {
      object.position.z += z;
      group.add(object);
      collisionWorld.addStatic(object, 'exterior');
      return object;
   };
   const addSandPath = (start, end) => {
      const path = createSandPath({ length: end - start, width: sandPathWidth });
      path.position.z += start;
      group.add(path);
   };

   placeAccess(createArchBridge({ length: bridgeCfg.length, width: bridgeCfg.width, waterLevel }), gateFrontZ - seam);

   const overlap = 2 * margin;
   const apothem = octagonApothem(octagonCfg.radius);
   const octagonZ = gateFrontZ + bridgeCfg.length + apothem - overlap;
   placeAccess(createOctagonIsland({ radius: octagonCfg.radius, waterLevel }), octagonZ);
   addSandPath(octagonZ - apothem, octagonZ + apothem);

   const causewayStart = octagonZ + apothem - overlap;
   const causewayEnd = causewayStart + causewayCfg.length;
   placeAccess(createCauseway({ length: causewayCfg.length, width: causewayCfg.width, waterLevel }), causewayStart);
   addSandPath(causewayStart, causewayEnd);

   const { moatMargin } = exteriorCfg;
   const foundationHalfX = halfWidth + cornerTowerRadius + cornerTowerPlinthExtra + margin;
   const foundationHalfZ = halfDepth + cornerTowerRadius + cornerTowerPlinthExtra + margin;
   const moat = {
      minX: -(foundationHalfX + moatMargin),
      maxX: foundationHalfX + moatMargin,
      minZ: -(foundationHalfZ + moatMargin),
      maxZ: causewayEnd,
   };
   const { bankWidth } = exteriorCfg;
   const solidBanks = {
      minX: moat.minX - bankWidth,
      maxX: moat.maxX + bankWidth,
      minZ: moat.minZ - bankWidth,
      maxZ: moat.maxZ + bankWidth,
   };
   const horizon = CONFIG.world.groundSize / 2;
   const banks = createBanks({ inner: moat, outer: solidBanks, waterLevel });
   group.add(banks);
   collisionWorld.addStatic(banks, 'exterior');
   const { outskirts } = CONFIG.world;
   const horizonBanks = createBanks({ inner: solidBanks, outer: { minX: -horizon, maxX: horizon, minZ: -horizon, maxZ: horizon }, waterLevel });
   group.add(horizonBanks);
   const groundCollider = createGroundCollider({ inner: solidBanks, outer: { minX: -horizon, maxX: horizon, minZ: -horizon, maxZ: horizon }, cell: outskirts.colliderCell });
   group.add(groundCollider);
   collisionWorld.addStatic(groundCollider, 'outskirts');
   group.add(createGroundSkirt({ inner: horizon, outer: outskirts.skirt }));
   const edge = horizon - outskirts.fenceInset;
   const fence = createBoundaryFence({ rect: { minX: -edge, maxX: edge, minZ: -edge, maxZ: edge }, height: exteriorCfg.fenceHeight });
   group.add(fence);
   collisionWorld.addStatic(fence, 'outskirts');
   addSandPath(causewayEnd - seam, causewayEnd + exteriorCfg.bankPathLength);

   const outerPath = createOuterPath(outskirts.path);
   group.add(outerPath.mesh);
   const spawnAt = { x: 0, z: causewayEnd + exteriorCfg.spawnOnBank };
   const trees = planTrees({ distanceToPath: outerPath.distanceTo, moat, limit: edge - outskirts.trees.spacing, spawn: spawnAt });
   const trunks = createTrunkColliders(trees);
   group.add(trunks);
   collisionWorld.addStatic(trunks, 'trees');

   const [portalX, portalZ] = CONFIG.portal.center;
   const portalSite = createPortalSite();
   for (const part of [portalSite.solid, portalSite.dynamic]) {
      part.position.set(portalX, 0, portalZ);
      group.add(part);
   }
   collisionWorld.addStatic(portalSite.solid);

   const torchAnchors = [];
   {
      const { placements: tp, wallOffset } = CONFIG.torches;
      const add = (kind, x, y, z, fx, fz, extra = {}) => torchAnchors.push({ kind, position: new THREE.Vector3(x, y, z), facing: new THREE.Vector3(fx, 0, fz).normalize(), ...extra });
      const rotate = (lx, lz, yaw) => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];
      for (const s of [-1, 1]) add('gate', s * tp.gate.x, tp.gate.y, gateFrontZ + wallOffset, 0, 1);
      const halfBlockDepth = blockCfg.depth / 2;
      for (const { yaw, x } of blocks) {
         const [fx, fz] = rotate(tp.building.facadeX, halfBlockDepth + wallOffset, yaw);
         const [nx, nz] = rotate(0, 1, yaw);
         add('building', x + fx, tp.building.y, blockCfg.centerZ + fz, nx, nz);
         const [ix, iz] = rotate(tp.building.interiorX, halfBlockDepth - buildingsCfg.wallThickness - wallOffset, yaw);
         add('building', x + ix, tp.building.y, blockCfg.centerZ + iz, -nx, -nz);
      }
      const chamberRadius = castleCfg.cornerTowerRadius - castleCfg.towerAccess.wallThickness;
      for (const sx of [-1, 1]) {
         for (const sz of [-1, 1]) {
            const d = Math.SQRT1_2 * (chamberRadius - wallOffset);
            add('cornerTower', sx * halfWidth + sx * d, castleCfg.walkwayHeight + tp.cornerTower.y, sz * halfDepth + sz * d, -sx, -sz);
         }
      }
      for (const [px, pz, yaw] of [[0, -halfDepth, Math.PI], [halfWidth, 0, Math.PI / 2], [-halfWidth, 0, -Math.PI / 2]]) {
         const [lx, lz] = rotate(tp.midTower.x, -castleCfg.midTowerDepth / 2 - wallOffset, yaw);
         const [nx, nz] = rotate(0, -1, yaw);
         add('midTower', px + lx, tp.midTower.y, pz + lz, nx, nz);
      }
      for (const { top } of portalSite.pedestals) {
         const ox = top.x, oz = top.z;
         const r = Math.hypot(ox, oz);
         const out = tp.pedestal.out;
         add('pedestal', portalX + ox + (ox / r) * out, tp.pedestal.postHeight, portalZ + oz + (oz / r) * out, -ox, -oz, { postHeight: tp.pedestal.postHeight });
      }
   }

   group.traverse((object) => {
      if (!object.isMesh) return;
      object.receiveShadow = true;
      object.castShadow = !object.userData.receiveOnly;
   });
   for (const flatGround of [water, banks, horizonBanks]) {
      flatGround.traverse((object) => { object.castShadow = false; });
   }

   scene.add(group);

   const spawnPosition = new THREE.Vector3(0, castleCfg.spawnHeight, causewayEnd + exteriorCfg.spawnOnBank);

   const shadowBounds = new THREE.Box3(
      new THREE.Vector3(-foundationHalfX, waterLevel, -foundationHalfZ),
      new THREE.Vector3(foundationHalfX, castleCfg.cornerTowerHeight + castleCfg.cornerTowerCrownHeight, gateFrontZ + bridgeCfg.length),
   );
   const portalOrigin = new THREE.Vector3(portalX, 0, portalZ);
   return { group, doors, spawnPosition, waterLevel, water, shadowBounds, portalSite, portalOrigin, trees, torchAnchors };
}
