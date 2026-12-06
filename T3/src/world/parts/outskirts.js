import * as THREE from 'three';
import { CONFIG } from '../../core/config.js';
import { MATERIALS } from '../materials.js';
import { createRandom } from '../random.js';

export function createGroundSkirt({ inner, outer }) {
   const shape = new THREE.Shape([
      new THREE.Vector2(-outer, -outer), new THREE.Vector2(outer, -outer),
      new THREE.Vector2(outer, outer), new THREE.Vector2(-outer, outer),
   ]);
   shape.holes.push(new THREE.Path([
      new THREE.Vector2(-inner, -inner), new THREE.Vector2(-inner, inner),
      new THREE.Vector2(inner, inner), new THREE.Vector2(inner, -inner),
   ]));
   const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), MATERIALS.ground);
   mesh.rotation.x = -Math.PI / 2;
   mesh.userData.receiveOnly = true;
   return mesh;
}

export function createGroundCollider({ inner, outer, cell }) {
   const group = new THREE.Group();
   const strip = (x0, x1, z0, z1) => {
      const width = x1 - x0;
      const depth = z1 - z0;
      const geometry = new THREE.PlaneGeometry(width, depth, Math.ceil(width / cell), Math.ceil(depth / cell));
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, MATERIALS.ground);
      mesh.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      mesh.visible = false;
      group.add(mesh);
   };
   strip(outer.minX, outer.maxX, inner.maxZ, outer.maxZ);
   strip(outer.minX, outer.maxX, outer.minZ, inner.minZ);
   strip(inner.maxX, outer.maxX, inner.minZ, inner.maxZ);
   strip(outer.minX, inner.minX, inner.minZ, inner.maxZ);
   return group;
}

export function createOuterPath({ points, width, lift, tile, sampleStep }) {
   const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
   const length = curve.getLength();
   const samples = Math.max(2, Math.ceil(length / sampleStep));
   const centers = curve.getSpacedPoints(samples);

   const positions = [];
   const uvs = [];
   const normals = [];
   const indices = [];
   const tangent = new THREE.Vector3();
   const side = new THREE.Vector3();
   for (let i = 0; i <= samples; i++) {
      curve.getTangentAt(i / samples, tangent);
      side.set(-tangent.z, 0, tangent.x).normalize().multiplyScalar(width / 2);
      const c = centers[i];
      positions.push(c.x - side.x, lift, c.z - side.z, c.x + side.x, lift, c.z + side.z);
      const v = (i / samples) * length / tile;
      uvs.push(0, v, width / tile, v);
      normals.push(0, 1, 0, 0, 1, 0);
      if (i < samples) {
         const a = i * 2;
         indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
   }
   const geometry = new THREE.BufferGeometry();
   geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
   geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
   geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
   geometry.setIndex(indices);
   geometry.computeVertexNormals();
   const normal = geometry.getAttribute('normal');
   if (normal.getY(0) < 0) {
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
   }

   const mesh = new THREE.Mesh(geometry, MATERIALS.dirt);
   mesh.name = 'caminho externo';
   mesh.userData.uvProjection = 'keep';
   mesh.userData.receiveOnly = true;

   const flat = centers.map((p) => [p.x, p.z]);
   const distanceTo = (x, z) => {
      let best = Infinity;
      for (let i = 0; i < flat.length - 1; i++) {
         const [ax, az] = flat[i];
         const [bx, bz] = flat[i + 1];
         const dx = bx - ax;
         const dz = bz - az;
         const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
         const ex = ax + dx * t - x;
         const ez = az + dz * t - z;
         best = Math.min(best, ex * ex + ez * ez);
      }
      return Math.sqrt(best);
   };
   return { mesh, distanceTo, length };
}

function distanceToRect(x, z, r) {
   const dx = Math.max(r.minX - x, 0, x - r.maxX);
   const dz = Math.max(r.minZ - z, 0, z - r.maxZ);
   return Math.hypot(dx, dz);
}

export function planTrees({ distanceToPath, moat, limit, spawn }) {
   const cfg = CONFIG.world.outskirts.trees;
   const random = createRandom(cfg.seed);
   const totalWeight = cfg.kinds.reduce((sum, k) => sum + k.weight, 0);
   const trees = [];
   const spacing2 = cfg.spacing * cfg.spacing;
   for (let tries = 0; trees.length < cfg.count && tries < cfg.count * cfg.maxTriesPerTree; tries++) {
      const x = (random() * 2 - 1) * limit;
      const z = (random() * 2 - 1) * limit;
      const toPath = distanceToPath(x, z);
      const toWater = distanceToRect(x, z, moat);
      if (toPath < cfg.band[0] || toWater < cfg.waterBand[0]) continue;
      if (toPath > cfg.band[1] && toWater > cfg.waterBand[1]) continue;
      if (Math.abs(x - spawn.x) < cfg.viewHalfWidth && z > moat.maxZ - 5 && z < spawn.z + cfg.viewBehind) continue;
      if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < spacing2)) continue;
      let pick = random() * totalWeight;
      const kind = cfg.kinds.find((k) => (pick -= k.weight) < 0) ?? cfg.kinds[0];
      trees.push({
         kind: kind.model,
         x,
         z,
         yaw: random() * Math.PI * 2,
         scale: kind.scale[0] + random() * (kind.scale[1] - kind.scale[0]),
      });
   }
   return trees;
}

export function createTrunkColliders(trees) {
   const { trunkRadius, trunkHeight, trunkSides } = CONFIG.world.outskirts.trees;
   const group = new THREE.Group();
   const geometry = new THREE.CylinderGeometry(1, 1, trunkHeight, trunkSides, 1, true);
   for (const tree of trees) {
      const trunk = new THREE.Mesh(geometry, MATERIALS.wood);
      trunk.scale.set(trunkRadius * tree.scale, 1, trunkRadius * tree.scale);
      trunk.position.set(tree.x, trunkHeight / 2, tree.z);
      trunk.rotation.y = tree.yaw;
      trunk.visible = false;
      group.add(trunk);
   }
   return group;
}
