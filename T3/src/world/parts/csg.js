import * as THREE from 'three';
import { CSG } from '../../../../libs/other/CSGMesh.js';

const IDENTITY = new THREE.Matrix4();

export function toCSG(mesh, materialIndex) {
   mesh.updateMatrix();
   return CSG.fromMesh(mesh, materialIndex);
}

function toMesh(csg, material) {
   const mesh = CSG.toMesh(csg, IDENTITY, material);
   mesh.castShadow = false;
   mesh.receiveShadow = false;
   return mesh;
}

export function carve(base, cutters, material, { simpleCollision = false, collision = null } = {}) {
   const mesh = carveSolid(base, cutters, material);
   if (simpleCollision) mesh.userData.collisionGeometries = collisionGeometries([base]);
   if (collision) mesh.userData.collisionGeometries = collisionGeometries(collision);
   return mesh;
}

function carveSolid(base, cutters, material) {
   let solid = toCSG(base, 0);
   for (const cutter of cutters) solid = solid.subtract(toCSG(cutter, cutter.userData.materialIndex ?? 1));
   if (!Array.isArray(material)) return toMesh(solid, material);

   const used = [...new Set(solid.polygons.map((p) => p.shared))].sort((a, b) => a - b);
   for (const polygon of solid.polygons) polygon.shared = used.indexOf(polygon.shared);
   return toMesh(solid, used.map((index) => material[index]));
}

export function withMaterialIndex(cutters, materialIndex) {
   for (const cutter of cutters) cutter.userData.materialIndex = materialIndex;
   return cutters;
}

export function unite(parts, material, { simpleCollision = false } = {}) {
   let solid = toCSG(parts[0], 0);
   for (let i = 1; i < parts.length; i++) solid = solid.union(toCSG(parts[i], 0));
   const mesh = toMesh(solid, material);
   if (simpleCollision) mesh.userData.collisionGeometries = collisionGeometries(parts);
   return mesh;
}

export function collisionGeometries(meshes) {
   return meshes.map((mesh) => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
   });
}

export function operand(geometry, [x, y, z] = [0, 0, 0], rotation = [0, 0, 0]) {
   const mesh = new THREE.Mesh(geometry);
   mesh.position.set(x, y, z);
   mesh.rotation.set(...rotation);
   return mesh;
}

export function archCutters({ width, height, depth, base: [x, y, z], yaw = 0, segments = 8 }) {
   const radius = width / 2;
   const spring = height - radius;
   const shape = new THREE.Shape();
   shape.moveTo(-radius, 0);
   shape.lineTo(radius, 0);
   shape.lineTo(radius, spring);
   for (let i = 1; i < segments; i++) {
      const a = (Math.PI * i) / segments;
      shape.lineTo(radius * Math.cos(a), spring + radius * Math.sin(a));
   }
   shape.lineTo(-radius, spring);
   shape.closePath();
   const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
   geometry.translate(0, 0, -depth / 2);
   return [operand(geometry, [x, y, z], [0, yaw, 0])];
}

export function intersect(a, b) {
   return toMesh(toCSG(a, 0).intersect(toCSG(b, 0)), null);
}
