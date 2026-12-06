import * as THREE from 'three';
import { mergeGeometries } from '../../../build/jsm/utils/BufferGeometryUtils.js';
import { applyBoxUV, applyCylinderUV } from './uvProjection.js';

const _axis = new THREE.Vector3();

function slimCopy(geometry, start = 0, count = Infinity, keepUV = false) {
   const source = geometry.index ? geometry.toNonIndexed() : geometry;
   const end = Math.min(source.getAttribute('position').count, start + count);
   const copy = new THREE.BufferGeometry();
   for (const name of ['position', 'normal']) {
      const attribute = source.getAttribute(name);
      copy.setAttribute(name, new THREE.BufferAttribute(attribute.array.slice(start * 3, end * 3), 3));
   }
   if (keepUV && source.getAttribute('uv')) {
      copy.setAttribute('uv', new THREE.BufferAttribute(source.getAttribute('uv').array.slice(start * 2, end * 2), 2));
   }
   if (source !== geometry) source.dispose();
   return copy;
}

function worldPiece(mesh, material, matrix, start, count) {
   const mode = mesh.userData.uvProjection ?? 'box';
   const geometry = slimCopy(mesh.geometry, start, count, mode === 'keep').applyMatrix4(matrix);
   if (mode === 'keep' && geometry.getAttribute('uv')) return geometry;
   const tile = material.userData.tile ?? 1;
   if (mode === 'cylinder') {
      _axis.set(0, 0, 0).applyMatrix4(matrix);
      return applyCylinderUV(geometry, tile, { center: _axis });
   }
   return applyBoxUV(geometry, tile);
}

export function batchStatic(root) {
   root.updateMatrixWorld(true);
   const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
   const buckets = new Map();
   const merged = [];

   const add = (material, mesh, geometry) => {
      const key = `${material.uuid}|${mesh.castShadow}|${mesh.receiveShadow}`;
      if (!buckets.has(key)) buckets.set(key, { material, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, geometries: [] });
      buckets.get(key).geometries.push(geometry);
   };

   const visit = (object) => {
      if (object.userData.dynamic) return;
      for (const child of [...object.children]) visit(child);
      if (!object.isMesh || !object.visible) return;

      const matrix = new THREE.Matrix4().multiplyMatrices(toRoot, object.matrixWorld);
      if (Array.isArray(object.material)) {
         for (const { start, count, materialIndex } of object.geometry.groups) {
            const material = object.material[materialIndex];
            add(material, object, worldPiece(object, material, matrix, start, count));
         }
      } else {
         add(object.material, object, worldPiece(object, object.material, matrix));
      }
      merged.push(object);
   };

   let before = 0;
   root.traverse((o) => { if (o.isMesh) before++; });
   visit(root);
   for (const mesh of merged) mesh.removeFromParent();

   for (const { material, castShadow, receiveShadow, geometries } of buckets.values()) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.name = `estatico:${material.name || material.uuid.slice(0, 6)}`;
      root.add(mesh);
      for (const geometry of geometries) geometry.dispose();
   }

   let after = 0;
   root.traverse((o) => { if (o.isMesh) after++; });
   return { before, after };
}
