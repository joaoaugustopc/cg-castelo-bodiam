import * as THREE from 'three';
import { lambertize } from './materials.js';

const _tree = new THREE.Matrix4();
const _part = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class Forest {
   constructor({ scene, trees }) {
      this.scene = scene;
      this.trees = trees;
      this.meshes = [];
   }

   attachModels(gltfs) {
      for (const [kind, gltf] of Object.entries(gltfs)) {
         if (!gltf) continue;
         const ofKind = this.trees.filter((t) => t.kind === kind);
         if (!ofKind.length) continue;
         const model = lambertize(gltf.scene.clone(true));
         model.updateMatrixWorld(true);
         const parts = [];
         model.traverse((part) => {
            if (!part.isMesh) return;
            for (const material of Array.isArray(part.material) ? part.material : [part.material]) prepareMaterial(material);
            parts.push(part);
         });
         const quadrants = [[], [], [], []];
         for (const tree of ofKind) quadrants[(tree.x >= 0 ? 1 : 0) + (tree.z >= 0 ? 2 : 0)].push(tree);
         for (const mine of quadrants) {
            if (!mine.length) continue;
            for (const part of parts) this.#instance(kind, part, mine);
         }
      }
   }

   setVisible(visible) {
      for (const mesh of this.meshes) mesh.visible = visible;
   }

   #instance(kind, part, mine) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, mine.length);
      mesh.name = `arvores ${kind}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mine.forEach((tree, i) => {
         _position.set(tree.x, 0, tree.z);
         _quaternion.setFromAxisAngle(_up, tree.yaw);
         _scale.setScalar(tree.scale);
         _tree.compose(_position, _quaternion, _scale);
         mesh.setMatrixAt(i, _part.multiplyMatrices(_tree, part.matrixWorld));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      this.meshes.push(mesh);
   }
}

function prepareMaterial(material) {
   if (material.transparent || material.map?.format === THREE.RGBAFormat) {
      material.transparent = false;
      material.alphaTest = 0.5;
      material.side = THREE.DoubleSide;
   }
}
