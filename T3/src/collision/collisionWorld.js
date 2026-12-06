import * as THREE from 'three';
import { Octree } from '../../../build/jsm/math/Octree.js';
import { Capsule } from '../../../build/jsm/math/Capsule.js';
import { CONFIG } from '../core/config.js';

export class CollisionWorld {
   #regions = new Map();
   #octrees = [];
   #triangleTester = new Octree();

   #doorBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).toNonIndexed());
   #doorTestCapsule = new Capsule();
   #rayBoxPoint = new THREE.Vector3();
   #doorBoxSize = new THREE.Vector3();
   #doorBoxCenter = new THREE.Vector3();
   #doorTriangle = new THREE.Triangle();

   constructor() {
      this.pending = [];
   }

   addStatic(object3D, region = 'castle') {
      this.pending.push({ object: object3D, region });
      return object3D;
   }

   build() {
      const roots = new Set();
      for (const { object } of this.pending) {
         let root = object;
         while (root.parent) root = root.parent;
         roots.add(root);
      }
      for (const root of roots) root.updateMatrixWorld(true);

      for (const { object, region } of this.pending) {
         if (!this.#regions.has(region)) this.#regions.set(region, { octree: new Octree(), added: 0 });
         this.#addTriangles(object, this.#regions.get(region));
      }

      const margin = CONFIG.world.octreeMargin;
      for (const { octree, added } of this.#regions.values()) {
         octree.calcBox();
         octree.box.min.subScalar(margin);
         octree.box.max.addScalar(margin);
         octree.split(0);
         console.assert(
            this.#triangleCount(octree) === added,
            'Octree descartou triangulos: alguma superficie ficou atravessavel (ver octreeMargin).'
         );
         this.#octrees.push(octree);
      }

      return this;
   }

   #triangleCount(octree) {
      const seen = new Set();
      const walk = (node) => {
         for (const triangle of node.triangles) seen.add(triangle);
         for (const sub of node.subTrees) walk(sub);
      };
      walk(octree);
      return seen.size;
   }

   #addTriangles(object, region) {
      object.traverse((child) => {
         if (!child.isMesh) return;
         for (const source of child.userData.collisionGeometries ?? [child.geometry]) {
            this.#addGeometry(source, child.matrixWorld, region);
         }
      });
   }

   #addGeometry(source, matrixWorld, region) {
      const indexed = source.index !== null;
      const geometry = indexed ? source.toNonIndexed() : source;
      const position = geometry.getAttribute('position');

      for (let i = 0; i < position.count; i += 3) {
         const a = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
         const b = new THREE.Vector3().fromBufferAttribute(position, i + 1).applyMatrix4(matrixWorld);
         const c = new THREE.Vector3().fromBufferAttribute(position, i + 2).applyMatrix4(matrixWorld);
         region.octree.addTriangle(new THREE.Triangle(a, b, c));
         region.added++;
      }

      if (indexed) geometry.dispose();
   }

   capsuleIntersect(capsule) {
      for (const octree of this.#octrees) {
         const hit = octree.capsuleIntersect(capsule);
         if (hit) return hit;
      }
      return false;
   }

   rayIntersect(ray) {
      let nearest = false;
      for (const octree of this.#octrees) {
         const hit = octree.rayIntersect(ray);
         if (hit && (!nearest || hit.distance < nearest.distance)) nearest = hit;
      }
      return nearest;
   }

   rayBoxIntersect(ray, box) {
      const point = ray.intersectBox(box, this.#rayBoxPoint);
      return point === null ? false : ray.origin.distanceTo(point);
   }

   boxIntersect(capsule, box) {
      box.getSize(this.#doorBoxSize);
      box.getCenter(this.#doorBoxCenter);
      this.#doorBoxMesh.scale.copy(this.#doorBoxSize);
      this.#doorBoxMesh.position.copy(this.#doorBoxCenter);
      this.#doorBoxMesh.updateMatrixWorld(true);

      const position = this.#doorBoxMesh.geometry.getAttribute('position');
      const matrixWorld = this.#doorBoxMesh.matrixWorld;
      const testCapsule = this.#doorTestCapsule.copy(capsule);
      let hit = false;

      for (let i = 0; i < position.count; i += 3) {
         this.#doorTriangle.a.fromBufferAttribute(position, i).applyMatrix4(matrixWorld);
         this.#doorTriangle.b.fromBufferAttribute(position, i + 1).applyMatrix4(matrixWorld);
         this.#doorTriangle.c.fromBufferAttribute(position, i + 2).applyMatrix4(matrixWorld);

         const result = this.#triangleTester.triangleCapsuleIntersect(testCapsule, this.#doorTriangle);
         if (result) {
            hit = true;
            testCapsule.translate(result.normal.multiplyScalar(result.depth));
         }
      }

      if (!hit) return false;

      const collisionVector = testCapsule.getCenter(new THREE.Vector3()).sub(capsule.getCenter(new THREE.Vector3()));
      const depth = collisionVector.length();
      return { normal: collisionVector.normalize(), depth };
   }
}

