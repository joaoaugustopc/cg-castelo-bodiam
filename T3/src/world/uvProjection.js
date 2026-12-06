import * as THREE from 'three';
import { CONFIG } from '../core/config.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();
const _t = new THREE.Vector3();
const _bt = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const TWO_PI = Math.PI * 2;

function nonIndexed(geometry) {
   return geometry.index ? geometry.toNonIndexed() : geometry;
}

function faceNormal(position, i, target) {
   _a.fromBufferAttribute(position, i);
   _b.fromBufferAttribute(position, i + 1);
   _c.fromBufferAttribute(position, i + 2);
   _ab.subVectors(_b, _a);
   _ac.subVectors(_c, _a);
   return target.crossVectors(_ab, _ac).normalize();
}

function planarTriangle(position, uv, i, n, tileSize, [du, dv]) {
   const { floorLimit } = CONFIG.textures.uv;
   if (Math.abs(n.y) > floorLimit) {
      const sign = n.y > 0 ? -1 : 1;
      for (let k = 0; k < 3; k++) {
         _a.fromBufferAttribute(position, i + k);
         uv.setXY(i + k, _a.x / tileSize + du, (sign * _a.z) / tileSize + dv);
      }
      return;
   }
   _t.crossVectors(_up, n).normalize();
   _bt.crossVectors(n, _t);
   for (let k = 0; k < 3; k++) {
      _a.fromBufferAttribute(position, i + k);
      uv.setXY(i + k, _a.dot(_t) / tileSize + du, _a.dot(_bt) / tileSize + dv);
   }
}

function ensureUV(geometry) {
   const count = geometry.getAttribute('position').count;
   let uv = geometry.getAttribute('uv');
   if (!uv || uv.count !== count || uv.itemSize !== 2) {
      uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
      geometry.setAttribute('uv', uv);
   }
   return uv;
}

export function swapUV(geometry) {
   const uv = geometry.getAttribute('uv');
   for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
   uv.needsUpdate = true;
   return geometry;
}

export function scaleUV(geometry, su, sv) {
   const uv = geometry.getAttribute('uv');
   for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
   uv.needsUpdate = true;
   return geometry;
}

const _side = new THREE.Vector3();
const _p = new THREE.Vector3();

export function applyAxisUV(geometry, tileSize, axis = new THREE.Vector3(0, 0, 1)) {
   const result = nonIndexed(geometry);
   const position = result.getAttribute('position');
   const uv = ensureUV(result);
   for (let i = 0; i + 2 < position.count; i += 3) {
      const n = faceNormal(position, i, _n);
      if (Math.abs(n.dot(axis)) > Math.SQRT1_2) {
         planarTriangle(position, uv, i, n, tileSize, [0, 0]);
         continue;
      }
      _side.crossVectors(n, axis).normalize();
      for (let k = 0; k < 3; k++) {
         _p.fromBufferAttribute(position, i + k);
         uv.setXY(i + k, _p.dot(axis) / tileSize, _p.dot(_side) / tileSize);
      }
   }
   uv.needsUpdate = true;
   return result;
}

export function applyBoxUV(geometry, tileSize, { offset = [0, 0] } = {}) {
   const result = nonIndexed(geometry);
   const position = result.getAttribute('position');
   const uv = ensureUV(result);
   for (let i = 0; i + 2 < position.count; i += 3) {
      planarTriangle(position, uv, i, faceNormal(position, i, _n), tileSize, offset);
   }
   uv.needsUpdate = true;
   return result;
}

function unwrap(angle, reference) {
   let delta = angle - reference;
   delta -= TWO_PI * Math.round(delta / TWO_PI);
   return reference + delta;
}

export function applyCylinderUV(geometry, tileSize, { center = new THREE.Vector3(), offset = [0, 0] } = {}) {
   const { floorLimit, radialLimit } = CONFIG.textures.uv;
   const result = nonIndexed(geometry);
   const position = result.getAttribute('position');
   const uv = ensureUV(result);
   const [du, dv] = offset;
   for (let i = 0; i + 2 < position.count; i += 3) {
      const n = faceNormal(position, i, _n);
      let cx = 0;
      let cz = 0;
      for (let k = 0; k < 3; k++) {
         cx += position.getX(i + k) / 3;
         cz += position.getZ(i + k) / 3;
      }
      cx -= center.x;
      cz -= center.z;
      const radius = Math.hypot(cx, cz);
      const radial = radius > 1e-6 ? (n.x * cx + n.z * cz) / radius : 0;
      if (Math.abs(n.y) > floorLimit || Math.abs(radial) < radialLimit) {
         planarTriangle(position, uv, i, n, tileSize, offset);
         continue;
      }
      const tiles = Math.max(1, Math.round((TWO_PI * radius) / tileSize));
      const sign = radial > 0 ? -1 : 1;
      const reference = Math.atan2(cz, cx);
      for (let k = 0; k < 3; k++) {
         const angle = unwrap(Math.atan2(position.getZ(i + k) - center.z, position.getX(i + k) - center.x), reference);
         uv.setXY(i + k, (sign * angle * tiles) / TWO_PI + du, position.getY(i + k) / tileSize + dv);
      }
   }
   uv.needsUpdate = true;
   return result;
}
