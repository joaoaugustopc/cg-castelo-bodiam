import * as THREE from 'three';
import { CONFIG } from '../core/config.js';

const _corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const _view = new THREE.Matrix4();
const _box = new THREE.Box3();

export function fitShadowToBounds(light, bounds) {
   const camera = light.shadow.camera;
   const { margin } = CONFIG.lighting.shadow;

   camera.position.copy(light.position);
   camera.lookAt(light.target.position);
   camera.updateMatrixWorld(true);
   _view.copy(camera.matrixWorld).invert();

   const { min, max } = bounds;
   for (let i = 0; i < 8; i++) {
      _corners[i].set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(_view);
   }
   _box.setFromPoints(_corners);

   camera.left = _box.min.x - margin;
   camera.right = _box.max.x + margin;
   camera.bottom = _box.min.y - margin;
   camera.top = _box.max.y + margin;
   camera.near = Math.max(0.1, -_box.max.z - margin);
   camera.far = -_box.min.z + margin;
   camera.updateProjectionMatrix();
}
