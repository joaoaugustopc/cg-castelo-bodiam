import * as THREE from 'three';
import { CONFIG } from '../../core/config.js';
import { MATERIALS, createEmblemMaterial, createGlowMaterial } from '../materials.js';
import { carve, operand } from './csg.js';
import { applyBoxUV, scaleUV } from '../uvProjection.js';
import { texture, textureSet } from '../../core/assets.js';

function leafGeometry(radius, thickness) {
   const points = [];
   const segments = 24;
   for (let i = 0; i <= segments; i++) {
      const a = (Math.PI * i) / segments;
      points.push(new THREE.Vector2(radius * Math.cos(a), radius * Math.sin(a)));
   }
   const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: thickness, bevelEnabled: false });
   return geometry.rotateX(-Math.PI / 2).translate(0, -thickness, 0);
}

export function createPortalSite() {
   const { dais, well, hatch, pedestal, portal, pedestalLight } = CONFIG.portal;
   const solid = new THREE.Group();
   const dynamic = new THREE.Group();
   dynamic.userData.dynamic = true;

   const base = operand(new THREE.CylinderGeometry(dais.radius, dais.radius + dais.flare, dais.height, 48), [0, dais.height / 2, 0]);
   const pit = operand(new THREE.CylinderGeometry(well.radius, well.radius, dais.height, 48), [0, well.floor + dais.height / 2, 0]);
   const daisMesh = carve(base, [pit], [MATERIALS.stoneLight, MATERIALS.stoneDark]);
   daisMesh.userData.uvProjection = 'cylinder';
   solid.add(daisMesh);
   const rim = new THREE.Mesh(new THREE.TorusGeometry(well.radius + hatch.rimTube, hatch.rimTube, 8, 48), MATERIALS.iron);
   rim.rotation.x = Math.PI / 2;
   rim.position.y = dais.height;
   solid.add(rim);

   const vortex = texture('vortex');
   vortex.center.set(0.5, 0.5);
   const discMaterial = createGlowMaterial('white', 'white', 0);
   discMaterial.map = vortex;
   discMaterial.emissiveMap = vortex;
   const disc = new THREE.Mesh(new THREE.CircleGeometry(well.radius - 0.02, 48), discMaterial);
   disc.rotation.x = -Math.PI / 2;
   disc.position.y = well.floor + 0.01;
   const ironTile = CONFIG.textures.weapon.ironTile;
   const ringMaterial = createGlowMaterial(portal.ringMetal, portal.ringColor, 0);
   ringMaterial.map = textureSet('iron').map;
   ringMaterial.normalMap = textureSet('iron').normalMap;
   const ringGeometry = scaleUV(new THREE.TorusGeometry(portal.ringRadius, portal.ringTube, 8, 48), (2 * Math.PI * portal.ringRadius) / ironTile, (2 * Math.PI * portal.ringTube) / ironTile);
   const ring = new THREE.Mesh(ringGeometry, ringMaterial);
   ring.rotation.x = Math.PI / 2;
   ring.position.y = well.floor + portal.ringLift;
   const portalLight = new THREE.PointLight(portal.color, 0, portal.lightDistance, 2);
   portalLight.position.y = dais.height + portal.lightLift;
   dynamic.add(disc, ring, portalLight);

   const leaves = [1, -1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, dais.height, side * well.radius);
      const geometry = leafGeometry(well.radius, hatch.thickness);
      if (side === 1) geometry.rotateY(Math.PI);
      geometry.translate(0, 0, -side * well.radius);
      const leaf = new THREE.Mesh(applyBoxUV(geometry, MATERIALS.wood.userData.tile ?? 1), MATERIALS.wood);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      const { straps } = hatch;
      const ironTileHatch = MATERIALS.iron.userData.tile ?? 1;
      const addIron = (width, length, x, z) => {
         const bar = new THREE.Mesh(applyBoxUV(new THREE.BoxGeometry(width, straps.height, length), ironTileHatch), MATERIALS.iron);
         bar.position.set(x, straps.height / 2, z);
         bar.castShadow = true;
         pivot.add(bar);
      };
      const reach = well.radius * Math.sqrt(1 - straps.at * straps.at);
      for (const x of [-straps.at * well.radius, straps.at * well.radius]) addIron(straps.width, reach, x, -side * (well.radius - reach / 2));
      addIron(2 * well.radius * 0.98, straps.edge, 0, -side * (well.radius - straps.edge / 2));
      pivot.userData.openSign = side;
      dynamic.add(pivot);
      return pivot;
   });

   const { shaft } = pedestal;
   const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 24);
   const baseGeometry = lathe([...pedestal.profile.filter(([, y]) => y <= shaft.bottom), [0, shaft.bottom]]);
   const capitalGeometry = lathe([[0, shaft.top], ...pedestal.profile.filter(([, y]) => y >= shaft.top)]);
   const shaftHeight = shaft.top - shaft.bottom;
   const shaftGeometry = new THREE.BoxGeometry(shaft.width, shaftHeight, shaft.width);
   const emblemGeometry = new THREE.PlaneGeometry(shaft.width * shaft.emblemInset, shaftHeight * shaft.emblemInset);
   const pedestals = [0, 1, 2, 3].map((i) => {
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      const x = Math.cos(angle) * pedestal.ringRadius;
      const z = Math.sin(angle) * pedestal.ringRadius;
      const facing = Math.atan2(-x, -z);
      for (const geometry of [baseGeometry, capitalGeometry]) {
         const mesh = new THREE.Mesh(geometry, MATERIALS.stoneLight);
         mesh.userData.uvProjection = 'cylinder';
         mesh.position.set(x, 0, z);
         solid.add(mesh);
      }
      const shaftMesh = new THREE.Mesh(shaftGeometry, MATERIALS.stoneLight);
      shaftMesh.position.set(x, shaft.bottom + shaftHeight / 2, z);
      shaftMesh.rotation.y = facing;
      solid.add(shaftMesh);
      const emblem = createEmblemMaterial(i);
      const holder = new THREE.Group();
      holder.position.copy(shaftMesh.position);
      holder.rotation.y = facing;
      for (const side of [1, -1]) {
         const plate = new THREE.Mesh(emblemGeometry, emblem);
         plate.position.z = side * (shaft.width / 2 + shaft.emblemGap);
         plate.rotation.y = side === 1 ? 0 : Math.PI;
         plate.receiveShadow = true;
         holder.add(plate);
      }
      dynamic.add(holder);
      const light = new THREE.PointLight(pedestalLight.color, 0, pedestalLight.distance, 2);
      light.position.set(x, pedestal.height + pedestalLight.lift, z);
      dynamic.add(light);
      return { index: i, top: new THREE.Vector3(x, pedestal.height + CONFIG.keys.radius, z), light, emblem };
   });

   return { solid, dynamic, leaves, portal: { disc, ring, light: portalLight, vortex }, pedestals };
}
